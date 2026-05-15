// Sticker-creator orchestration.
//
// Owns the modal-open state, the rail-refresh counter, and three
// callbacks the editor passes down: opening the wizard, completing
// it (ingest + drop on canvas), and long-pressing an existing user
// sticker for deletion. Pulled out so editor.tsx doesn't have to
// bundle the imports for confirmDelete, addUserSticker, etc.
//
// Optional second leg: after the local sticker is saved, surface a
// publish sheet so the user can register it as a server asset. The
// canvas drop happens immediately (the user just expressed intent to
// place it), so cancelling the publish sheet costs nothing — the
// sticker is already on disk and on the canvas.

import { useCallback, useState } from 'react';

import {
  addUserSticker,
  attachServerIdToUserSticker,
  deleteUserSticker,
  type UserSticker,
} from '@/lib/assets/UserStickerStore';
import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, confirmDelete, promptLogin } from '@/lib/dialogs';
import { hashOfAssetSource, filenameOf } from '@/lib/assetSource';
import { storePathFor } from '@/lib/assets/AssetStore';
import { ApiError, deleteAsset, isSignedIn, publishSticker, type AssetVisibility } from '@/online';

const TAG = '[phosom:assets]';

type Args = {
  /** Adds a sticker drawImage op at the canvas's default sticker spot. */
  addSticker: (uri: string) => void;
};

/** Snapshot of the just-saved local sticker passed to the publish sheet. */
type PublishCandidate = {
  /** Local user_stickers row id so we can write back server_id + image_url
     after a successful publish. */
  localId: string;
  fileUri: string;
  ext: string;
};

export type StickerCreatorController = {
  open: boolean;
  refreshKey: number;
  onRequestOpen: () => void;
  onClose: () => void;
  onLongPressUserSticker: (sticker: UserSticker) => void;
  onComplete: (uri: string, options: { removedBackground: boolean }) => Promise<void>;
  /** Publish-sheet fields. Null when no candidate is queued. */
  publishCandidate: PublishCandidate | null;
  publishing: boolean;
  onCancelPublish: () => void;
  onConfirmPublish: (input: {
    title: string;
    isPublic: AssetVisibility;
    categoryIds: number[];
  }) => Promise<void>;
};

function extOfFilename(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : 'png';
}

export function useStickerCreator({ addSticker }: Args): StickerCreatorController {
  const dialog = useDialog();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [publishCandidate, setPublishCandidate] = useState<PublishCandidate | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Signature matches StickerCreatorModal's onComplete prop. The
  // `removedBackground` flag isn't surfaced anywhere yet; accept it
  // explicitly so the contract is visible at the call site.
  const onComplete = useCallback(
    async (uri: string, _options: { removedBackground: boolean }) => {
      try {
        const sticker = await addUserSticker(uri);
        setOpen(false);
        setRefreshKey((n) => n + 1);
        // Drop the freshly-added sticker on the canvas as a sensible
        // default — the user just expressed intent to use it.
        addSticker(sticker.uri);

        // Publish-prompt second leg. We resolve the canonical store
        // path so the upload reads the deduped file instead of the
        // possibly-transient picker output. addUserSticker always
        // returns a content-addressed source — the optional typing on
        // UserSticker.source exists only for the remote-sync path
        // where bytes aren't yet ingested.
        if (!sticker.source) return;
        const filePath = storePathFor(sticker.source);
        const hash = hashOfAssetSource(sticker.source);
        if (!filePath || !hash) {
          // Legacy non-content-addressed source — shouldn't happen for
          // newly-ingested stickers, but guard anyway.
          return;
        }
        if (!(await isSignedIn())) {
          // Anonymous — silently skip the publish leg. The user can
          // sign in and republish from sticker management later.
          return;
        }
        const ok = await dialog.confirm({
          title: '서버에 게시할까요?',
          message: '둘러보기에서 다른 사람도 쓸 수 있게 공개하거나, 비공개로 내 계정에 보관할 수 있어요.',
          confirmText: '게시하기',
          cancelText: '나중에',
        });
        if (!ok) return;
        setPublishCandidate({
          localId: sticker.id,
          fileUri: filePath,
          ext: extOfFilename(filenameOf(sticker.source)),
        });
      } catch (e) {
        alertActionFailed('스티커 저장 실패', e);
      }
    },
    [addSticker, dialog],
  );

  const onLongPressUserSticker = useCallback((sticker: UserSticker) => {
    confirmDelete({
      name: '스티커',
      onDelete: async () => {
        console.log(
          `${TAG} delete user sticker start id=${sticker.id} serverId=${sticker.serverId ?? '-'}`,
        );
        try {
          // Mirror the delete to the server when the row has a
          // backend counterpart. Doing this BEFORE the local drop so a
          // server failure (offline / 401) leaves the rail intact —
          // otherwise the next syncRemoteStickers() pass would re-pull
          // the same asset and the user would see the sticker pop back
          // in, which looks like a bug. 404 + 'AS001' (already gone /
          // not owned) is the exception: 서버에 이미 없는 자산을 매번
          // 다시 시도하지 않도록 로컬도 함께 정리한다.
          if (sticker.serverId) {
            if (!(await isSignedIn())) {
              promptLogin('스티커를 삭제하려면 로그인해 주세요.');
              return;
            }
            console.log(
              `${TAG} delete server asset serverId=${sticker.serverId}`,
            );
            try {
              await deleteAsset(sticker.serverId);
            } catch (err) {
              if (err instanceof ApiError && err.status === 404 && err.code === 'AS001') {
                console.log(
                  `${TAG} server asset already gone serverId=${sticker.serverId}, cleaning local only`,
                );
              } else {
                throw err;
              }
            }
          }
          await deleteUserSticker(sticker.id);
          setRefreshKey((n) => n + 1);
          console.log(`${TAG} delete user sticker ok id=${sticker.id}`);
        } catch (e) {
          console.warn(
            `${TAG} delete user sticker failed id=${sticker.id} serverId=${sticker.serverId ?? '-'}`,
            e,
          );
          alertActionFailed('삭제 실패', e);
        }
      },
    });
  }, []);

  const onCancelPublish = useCallback(() => {
    if (publishing) return;
    setPublishCandidate(null);
  }, [publishing]);

  const onConfirmPublish = useCallback(
    async (input: {
      title: string;
      isPublic: AssetVisibility;
      categoryIds: number[];
    }) => {
      if (!publishCandidate || publishing) return;
      if (!(await isSignedIn())) {
        promptLogin('게시하려면 먼저 로그인해 주세요.');
        return;
      }
      setPublishing(true);
      console.log(
        `${TAG} sticker publish requested title="${input.title}" isPublic=${input.isPublic} categories=[${input.categoryIds.join(',')}]`,
      );
      try {
        const asset = await publishSticker({
          fileUri: publishCandidate.fileUri,
          ext: publishCandidate.ext,
          title: input.title,
          isPublic: input.isPublic,
          categoryIds: input.categoryIds,
        });
        console.log(`${TAG} sticker publish ok id=${asset.id}`);
        // Back-link the server identifiers onto the local row so a
        // future syncRemoteStickers() pass can dedupe by server_id
        // and a reinstall can recover this sticker from /users/me/assets.
        await attachServerIdToUserSticker(
          publishCandidate.localId,
          asset.id,
          asset.imageUrl,
        ).catch((e) =>
          console.warn(`${TAG} attachServerId failed localId=${publishCandidate.localId}`, e),
        );
        toast.show({ kind: 'success', message: '스티커를 게시했어요.' });
        setPublishCandidate(null);
      } catch (e) {
        console.warn(`${TAG} sticker publish failed`, e);
        alertActionFailed('게시 실패', e);
      } finally {
        setPublishing(false);
      }
    },
    [publishCandidate, publishing, toast],
  );

  return {
    open,
    refreshKey,
    onRequestOpen: useCallback(() => setOpen(true), []),
    onClose: useCallback(() => setOpen(false), []),
    onLongPressUserSticker,
    onComplete,
    publishCandidate,
    publishing,
    onCancelPublish,
    onConfirmPublish,
  };
}
