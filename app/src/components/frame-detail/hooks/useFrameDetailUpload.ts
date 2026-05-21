import { useCallback, useEffect, useState } from 'react';

import { isSignedIn, uploadFrame, type Frame, type FrameVisibility } from '@/online';
import { useDialog } from '@/components/dialog/DialogProvider';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';
import { getCanvasOp, type Preset } from '@/lib/operations';
import { SERVER_CACHE_DIR } from '@/lib/paths';
import { deletePreset, packPreset, type LoadedPreset } from '@/lib/preset';

function asVisibility(value: string | undefined): FrameVisibility {
  if (value === 'LINK_ONLY' || value === 'PRIVATE') return value;
  return 'PUBLIC';
}

type Args = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  canUpload: boolean;
  /** Set by editor save in edit mode — opens the "지금 게시 / 나중에"
     dialog so a user editing a previously-saved frame can opt into
     upload. Mutually exclusive with {@link autoUpload}. */
  promptUpload: string | undefined;
  /** Set by frame-register when the user already chose a server
     visibility there (PUBLIC / LINK_ONLY / PRIVATE). Skip the
     dialog and run upload directly — the visibility intent is
     already explicit and a second confirmation just adds friction. */
  autoUpload?: string;
  /** Visibility chosen on frame-register before navigation here. The
      string flows through router params, so the type narrows back to
      FrameVisibility via {@link asVisibility}. */
  pendingVisibility?: string;
  /** Comma-separated category ids serialized by frame-register. Parsed
      into number[] right before uploadFrame; empty or undefined means
      "no categories" — uploadFrame omits the field and the server
      treats it as an empty list. */
  pendingCategoryIds?: string;
};

function parseCategoryIds(raw: string | undefined): number[] | undefined {
  if (!raw) return undefined;
  const ids = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return ids.length > 0 ? ids : undefined;
}

export function useFrameDetailUpload({
  loaded,
  resolvedPath,
  canUpload,
  promptUpload,
  autoUpload,
  pendingVisibility,
  pendingCategoryIds,
}: Args) {
  const dialog = useDialog();
  const [uploading, setUploading] = useState(false);
  const [askedUpload, setAskedUpload] = useState(false);
  const [autoUploadFired, setAutoUploadFired] = useState(false);

  const upload = useCallback(async () => {
    if (!loaded || !resolvedPath || uploading) return;
    if (!(await isSignedIn())) {
      promptLogin('게시하려면 먼저 로그인해 주세요.');
      return;
    }
    const canvasOp = getCanvasOp(loaded.preset);
    if (!canvasOp) {
      void dialog.alert({ title: '게시 실패', message: '프레임 크기를 확인할 수 없어요.' });
      return;
    }
    if (!loaded.thumbnailUri) {
      void dialog.alert({
        title: '게시 실패',
        message: '썸네일이 없어요. 에디터에서 다시 저장해 주세요.',
      });
      return;
    }
    setUploading(true);
    console.log(
      `[phosom:upload] publish requested presetId=${loaded.preset.meta.id} ` +
        `name="${loaded.preset.meta.name}" canvas=${canvasOp.width}x${canvasOp.height}`,
    );
    try {
      // The new upload flow takes the live Preset object (so the
      // translate layer can walk operations and PUT each asset
      // individually); width/height ride inside the preset's
      // createCanvas op and don't need to be passed separately.
      const isPublic = asVisibility(pendingVisibility);
      const categoryIds = parseCategoryIds(pendingCategoryIds);
      const frame = await uploadFrame({
        preset: loaded.preset,
        thumbnailUri: loaded.thumbnailUri,
        isPublic,
        categoryIds,
      });
      // Populate the server-cache with the freshly-uploaded preset
      // bytes so the next router.replace lands on a "downloaded"
      // detail screen and the user is not asked to re-download what
      // they just authored. We re-pack with server-authoritative meta
      // (id = shareId, author = server nickname) so locatePreset
      // picks it up via {@link getCachedServerPresetUri} the same
      // way it would after a manual download.
      await populateServerCacheAfterUpload(loaded, frame).catch((e) => {
        console.warn(`[phosom:upload] server-cache populate failed`, e);
      });
      // The server now hosts the frame — drop the local copy so 내 프레임
      // doesn't show duplicate tiles. Drop by presetId so the helper
      // can also clear the index entry, not just the file.
      await deletePreset(loaded.preset.meta.id).catch((err) => {
        console.warn('[phosom:upload] publish: deletePreset failed', loaded.preset.meta.id, err);
      });
      console.log(
        `[phosom:upload] publish ok presetId=${loaded.preset.meta.id} → shareId=${frame.id}`,
      );
      openFrameDetail({ presetId: frame.id, replace: true });
    } catch (e) {
      console.warn(`[phosom:upload] publish failed presetId=${loaded.preset.meta.id}`, e);
      alertActionFailed('게시 실패', e);
    } finally {
      setUploading(false);
    }
  }, [loaded, resolvedPath, uploading, dialog, pendingVisibility]);

  // After saving from the editor edit flow we land here with
  // promptUpload=1. Ask once whether to publish; "지금 게시" is listed
  // first so platforms that bold the leading button highlight it.
  useEffect(() => {
    if (askedUpload) return;
    if (promptUpload !== '1') return;
    if (!canUpload) return;
    setAskedUpload(true);
    void dialog
      .confirm({
        title: '온라인에 게시할까요?',
        message: `"${loaded!.preset.meta.name}" 프레임을 모두에게 공개합니다.`,
        confirmText: '지금 게시',
        cancelText: '나중에',
      })
      .then((ok) => {
        if (ok) void upload();
      });
  }, [promptUpload, canUpload, askedUpload, dialog, loaded, upload]);

  // Register flow already collected the visibility intent — skip the
  // dialog and upload directly. Guarded by autoUploadFired so a re-
  // render after navigation doesn't re-trigger the upload.
  useEffect(() => {
    if (autoUploadFired) return;
    if (autoUpload !== '1') return;
    if (!canUpload) return;
    setAutoUploadFired(true);
    void upload();
  }, [autoUpload, canUpload, autoUploadFired, upload]);

  return { uploading, upload };
}

/**
 * Mirror what {@link resolveServerPresetUri} would do after a fresh
 * download, but using the bytes we already have in memory from the
 * just-completed upload. The server cache file is keyed by shareId
 * and the meta is rewritten to be server-authoritative so subsequent
 * detail-screen mounts find a `server-cached` location instead of
 * reporting the preset as undownloaded.
 */
async function populateServerCacheAfterUpload(
  loaded: LoadedPreset,
  frame: Frame,
): Promise<void> {
  if (!loaded.thumbnailUri) return;
  const serverMetaPreset: Preset = {
    meta: {
      ...loaded.preset.meta,
      id: frame.id,
      name: frame.name,
      description: frame.description ?? loaded.preset.meta.description ?? '',
      author: frame.owner.name,
      updatedAt: Date.now(),
      thumbnail: 'thumbnail.png',
    },
    operations: loaded.preset.operations,
  };
  await packPreset({
    preset: serverMetaPreset,
    thumbnailUri: loaded.thumbnailUri,
    outDir: SERVER_CACHE_DIR,
    skipIndex: true,
    resolveCtx: { extractDir: loaded.extractDir },
  });
}
