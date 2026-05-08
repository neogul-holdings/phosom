import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { deleteFrame, type Frame } from '@/online';
import { useDialog } from '@/components/dialog/DialogProvider';
import { hasBundledPresetById } from '@/lib/bundledPresets';
import { toggleBookmark, type BookmarkKind } from '@/lib/bookmarks';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { exportPresetFile, SharingUnavailableError } from '@/lib/exportPreset';
import { pickThumbnailFromGallery } from '@/lib/pickThumbnail';
import { deletePreset, packPreset, type LoadedPreset } from '@/lib/preset';

type Args = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  serverFrame: Frame | null;
  displayName: string;
  isLocalUserPreset: boolean;
  canEditThumbnail: boolean;
  presetId: string | undefined;
  setBookmarked: (v: boolean) => void;
  // The screen owns thumbnailOverride so the view-model can fold it into
  // displayThumbnail. We just publish the setter here.
  setThumbnailOverride: (v: string | null) => void;
};

export type FrameDetailMutations = {
  deleting: boolean;
  handleDelete: () => void;
  updatingThumbnail: boolean;
  editThumbnail: () => Promise<void>;
  exportFrame: () => Promise<void>;
  handleToggleBookmark: () => Promise<void>;
};

function bookmarkKindFor(
  presetId: string,
  isLocalUserPreset: boolean,
): BookmarkKind {
  if (isLocalUserPreset) return 'local';
  if (hasBundledPresetById(presetId)) return 'bundled';
  return 'server';
}

export function useFrameDetailMutations({
  loaded,
  resolvedPath,
  serverFrame,
  displayName,
  isLocalUserPreset,
  canEditThumbnail,
  presetId,
  setBookmarked,
  setThumbnailOverride,
}: Args): FrameDetailMutations {
  const dialog = useDialog();
  const [deleting, setDeleting] = useState(false);
  const [updatingThumbnail, setUpdatingThumbnail] = useState(false);

  const handleToggleBookmark = useCallback(async () => {
    if (!presetId) return;
    const kind = bookmarkKindFor(presetId, isLocalUserPreset);
    const next = await toggleBookmark(presetId, kind);
    setBookmarked(next);
  }, [presetId, isLocalUserPreset, setBookmarked]);

  const editThumbnail = useCallback(async () => {
    if (!canEditThumbnail || !resolvedPath || updatingThumbnail || !loaded) return;
    const newUri = await pickThumbnailFromGallery();
    if (!newUri) return;
    setUpdatingThumbnail(true);
    try {
      // Repack the existing preset zip with the new thumbnail. The preset
      // body is unchanged; only the thumbnail.png inside the archive is
      // replaced.
      await packPreset({ preset: loaded.preset, thumbnailUri: newUri });
      setThumbnailOverride(newUri);
    } catch (e) {
      alertActionFailed('썸네일 변경 실패', e);
    } finally {
      setUpdatingThumbnail(false);
    }
  }, [canEditThumbnail, resolvedPath, updatingThumbnail, loaded, setThumbnailOverride]);

  const handleDelete = useCallback(() => {
    if (deleting) return;
    if (!serverFrame && !isLocalUserPreset) return;
    const targetName = serverFrame?.name ?? displayName;
    confirmDeleteFrame({
      name: targetName,
      onDelete: async () => {
        setDeleting(true);
        try {
          if (serverFrame) {
            // Frame.id is the public shareId; the DELETE endpoint takes
            // the numeric Long PK, exposed as Frame.serverId.
            console.log(
              `[phosom:frames] delete server serverId=${serverFrame.serverId} shareId=${serverFrame.id}`,
            );
            await deleteFrame(serverFrame.serverId);
          } else if (presetId) {
            console.log(`[phosom:frames] delete local presetId=${presetId}`);
            await deletePreset(presetId);
          }
          router.back();
        } catch (e) {
          console.warn('[phosom:frames] delete failed', e);
          alertActionFailed('삭제 실패', e);
        } finally {
          setDeleting(false);
        }
      },
    });
  }, [deleting, serverFrame, isLocalUserPreset, presetId, displayName]);

  const exportFrame = useCallback(async () => {
    if (!resolvedPath) return;
    try {
      await exportPresetFile({ presetPath: resolvedPath, displayName });
    } catch (e) {
      if (e instanceof SharingUnavailableError) {
        void dialog.alert({
          title: '공유 불가',
          message: '이 기기에서는 파일 공유를 지원하지 않아요.',
        });
        return;
      }
      alertActionFailed('내보내기 실패', e);
    }
  }, [resolvedPath, displayName, dialog]);

  return {
    deleting,
    handleDelete,
    updatingThumbnail,
    editThumbnail,
    exportFrame,
    handleToggleBookmark,
  };
}
