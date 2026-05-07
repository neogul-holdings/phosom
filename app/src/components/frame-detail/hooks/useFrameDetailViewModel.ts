import { useMemo } from 'react';

import type { Frame, SessionUser } from '@/online';
import { getCanvasOp } from '@/lib/operations';
import type { LoadedPreset } from '@/lib/preset';
import { PRESETS_DIR } from '@/lib/preset';

type Args = {
  loaded: LoadedPreset | null;
  serverFrame: Frame | null;
  user: SessionUser | null;
  online: boolean;
  resolvedPath: string | null;
  thumbnailOverride: string | null;
  isServerFrame: boolean;
  isDownloaded: boolean;
};

export type FrameDetailViewModel = {
  displayName: string;
  displayDescription: string;
  displayAuthor: string;
  updatedDate: string;
  displayThumbnail: string | null;
  aspectRatio: number;
  isLocalUserPreset: boolean;
  canDelete: boolean;
  canUpload: boolean;
  canEditThumbnail: boolean;
  showDownloadedBadge: boolean;
};

export function useFrameDetailViewModel({
  loaded,
  serverFrame,
  user,
  online,
  resolvedPath,
  thumbnailOverride,
  isServerFrame,
  isDownloaded,
}: Args): FrameDetailViewModel {
  return useMemo(() => {
    const displayName = loaded?.preset.meta.name ?? serverFrame?.name ?? '';
    const displayDescription =
      loaded?.preset.meta.description ?? serverFrame?.description ?? '';
    const displayAuthor =
      serverFrame?.owner.name ?? loaded?.preset.meta.author ?? '';
    const dateSource =
      loaded?.preset.meta.updatedAt ?? serverFrame?.createdAt ?? null;
    const updatedDate = dateSource
      ? new Date(dateSource).toLocaleDateString('ko-KR', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : '';

    const canvas = loaded ? getCanvasOp(loaded.preset) : null;
    const aspectRatio = canvas
      ? canvas.width / canvas.height
      : serverFrame
        ? serverFrame.width / serverFrame.height
        : 1;

    const localThumbnail = loaded?.thumbnailUri ?? null;
    const remoteThumbnail = serverFrame?.thumbnailUrl ?? null;
    const displayThumbnail =
      thumbnailOverride ?? localThumbnail ?? remoteThumbnail;

    // Local-only preset: pack on disk, no server twin. Bundled presets
    // resolve under the app bundle and must stay read-only.
    const isLocalUserPreset =
      !serverFrame && !!resolvedPath && resolvedPath.startsWith(PRESETS_DIR);
    const canDelete =
      (!!serverFrame && !!user && serverFrame.owner.id === user.id && online) ||
      isLocalUserPreset;
    const canUpload =
      !!resolvedPath && !!loaded && !serverFrame && !!user && online;
    const canEditThumbnail = isLocalUserPreset && !!resolvedPath;
    // The check badge marks frames whose preset zip is locally available.
    const showDownloadedBadge = !isServerFrame || isDownloaded;

    return {
      displayName,
      displayDescription,
      displayAuthor,
      updatedDate,
      displayThumbnail,
      aspectRatio,
      isLocalUserPreset,
      canDelete,
      canUpload,
      canEditThumbnail,
      showDownloadedBadge,
    };
  }, [
    loaded,
    serverFrame,
    user,
    online,
    resolvedPath,
    thumbnailOverride,
    isServerFrame,
    isDownloaded,
  ]);
}
