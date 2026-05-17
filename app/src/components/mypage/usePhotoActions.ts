// Photo preview modal callbacks for the mypage route. Owns the
// delete + backup flows so the route component just wires the hook
// output into <PhotoPreviewModal>.
//
// Delete: when the row carries a server id we issue the server delete
// first, but treat its failure as non-fatal — a 404 from a previously-
// deleted remote or a network blip shouldn't strand the user with a
// tombstone they can't get rid of locally. Local row is dropped and
// the in-memory list is updated unconditionally.
//
// Backup: only meaningful when the photo records the originating
// server frame (`serverFrameId`). Re-shapes the captured row with the
// server id + CDN URL it returns and keeps the preview modal pointed
// at the updated record so the action button collapses immediately.

import { useCallback } from 'react';

import { useToast } from '@/components/toast/ToastProvider';
import {
  CapturedPhotoRecord,
  deleteCapturedPhoto,
  markBackedUp,
} from '@/lib/capturedPhotos';
import { alertActionFailed } from '@/lib/dialogs';
import { capturedPhotoUri } from '@/lib/paths';
import { backupPhoto, deletePhoto as deleteServerPhoto } from '@/online';

function guessPhotoExt(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : 'png';
}

type Args = {
  /** useMyPhotos.mutate — 다른 그리드 hook의 mutate와 동일한 모양. */
  mutatePhotos: (updater: (prev: CapturedPhotoRecord[]) => CapturedPhotoRecord[]) => void;
  setPreviewPhoto: (p: CapturedPhotoRecord | null) => void;
};

export type PhotoActions = {
  onDelete: (p: CapturedPhotoRecord) => Promise<void>;
  onBackup: (p: CapturedPhotoRecord) => Promise<void>;
};

export function usePhotoActions({ mutatePhotos, setPreviewPhoto }: Args): PhotoActions {
  const toast = useToast();

  const onDelete = useCallback(
    async (p: CapturedPhotoRecord) => {
      if (p.serverId) {
        try {
          await deleteServerPhoto(p.serverId);
        } catch (e) {
          console.warn('[phosom:photos] server delete failed', e);
          toast.show({
            kind: 'info',
            message: '클라우드에서 못 지웠지만 기기에서는 삭제했어요.',
          });
        }
      }
      await deleteCapturedPhoto(p.id);
      setPreviewPhoto(null);
      mutatePhotos((prev) => prev.filter((x) => x.id !== p.id));
    },
    [mutatePhotos, setPreviewPhoto, toast],
  );

  const onBackup = useCallback(
    async (p: CapturedPhotoRecord) => {
      if (!p.serverFrameId) return;
      try {
        const ext = guessPhotoExt(p.filename);
        const photo = await backupPhoto({
          fileUri: capturedPhotoUri(p.filename),
          ext,
          frameId: p.serverFrameId,
          frameTitle: p.presetName ?? '',
        });
        await markBackedUp(p.id, {
          serverId: photo.id,
          imageUrl: photo.imageUrl,
        });
        const next = { ...p, serverId: photo.id, imageUrl: photo.imageUrl };
        mutatePhotos((prev) => prev.map((x) => (x.id === p.id ? next : x)));
        setPreviewPhoto(next);
        toast.show({ kind: 'success', message: '클라우드에 백업했어요.' });
      } catch (e) {
        console.warn('[phosom:photos] manual backup failed', e);
        alertActionFailed('백업 실패', e);
      }
    },
    [mutatePhotos, setPreviewPhoto, toast],
  );

  return { onDelete, onBackup };
}
