import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { deleteFrame, type Frame } from '@/online';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';
import { entityBus } from '@/lib/entityBus';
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
  // The screen owns thumbnailOverride so the view-model can fold it into
  // displayThumbnail. We just publish the setter here.
  setThumbnailOverride: (v: string | null) => void;
};

export type FrameDetailMutations = {
  deleting: boolean;
  handleDelete: () => void;
  updatingThumbnail: boolean;
  editThumbnail: () => Promise<void>;
};

export function useFrameDetailMutations({
  loaded,
  resolvedPath,
  serverFrame,
  displayName,
  isLocalUserPreset,
  canEditThumbnail,
  presetId,
  setThumbnailOverride,
}: Args): FrameDetailMutations {
  const [deleting, setDeleting] = useState(false);
  const [updatingThumbnail, setUpdatingThumbnail] = useState(false);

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
            // 다른 화면(마이페이지·탐색)의 grid가 이 frame을 들고 있으면
            // 인메모리에서 제거되도록 broadcast.
            entityBus.emit({ type: 'delete', entity: 'frame', id: serverFrame.id });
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

  return {
    deleting,
    handleDelete,
    updatingThumbnail,
    editThumbnail,
  };
}
