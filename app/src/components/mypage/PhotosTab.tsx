import React from 'react';

import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';
import type { CapturedPhotoRecord } from '@/lib/capturedPhotos';
import { capturedPhotoUri } from '@/lib/paths';

type Props = {
  photos: CapturedPhotoRecord[];
  onPress: (photo: CapturedPhotoRecord) => void;
};

export function PhotosTab({ photos, onPress }: Props) {
  if (photos.length === 0) {
    return <EmptyState icon="camera" label="아직 촬영한 사진이 없어요" />;
  }
  return (
    <>
      {photos.map((photo) => (
        <GridTile
          key={photo.id}
          name={photo.presetName ?? ''}
          thumbnailUri={capturedPhotoUri(photo.filename)}
          onPress={() => onPress(photo)}
          showLabel={!!photo.presetName}
        />
      ))}
    </>
  );
}
