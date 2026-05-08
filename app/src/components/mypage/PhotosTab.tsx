import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';
import { ThemeA } from '@/constants/theme';
import { resolvePhotoUri, type CapturedPhotoRecord } from '@/lib/capturedPhotos';

type Props = {
  photos: CapturedPhotoRecord[];
  onPress: (photo: CapturedPhotoRecord) => void;
};

function CloudBadge() {
  return (
    <View style={styles.cloudBadge} accessibilityLabel="클라우드에 백업됨">
      <Icon name="cloud" size={12} color="#fff" />
    </View>
  );
}

export function PhotosTab({ photos, onPress }: Props) {
  if (photos.length === 0) {
    return <EmptyState icon="camera" label="아직 촬영한 사진이 없어요" />;
  }
  return (
    <>
      {photos.map((photo) => {
        const uri = resolvePhotoUri(photo);
        return (
          <GridTile
            key={photo.id}
            name={photo.presetName ?? ''}
            thumbnailUri={uri ?? undefined}
            onPress={() => onPress(photo)}
            showLabel={!!photo.presetName}
            topRightBadge={photo.serverId ? <CloudBadge /> : null}
          />
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  cloudBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
});
