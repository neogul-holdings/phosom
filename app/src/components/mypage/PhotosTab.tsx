// 마이페이지 사진 탭. 6 그리드 통일에서 GridSubViewProps<CapturedPhotoRecord>
// 시그니처로 정렬. 사진 도메인은 무한 스크롤 hook 대신 SQLite 직접 read를
// 사용하지만, 탭 외부에서 보면 다른 그리드와 동일한 모양으로 동작한다.
// presetName이 빈 문자열일 때 label 자체를 omit하는 점만 도메인 고유.

import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import { ThemeA } from '@/constants/theme';
import { resolvePhotoUri, type CapturedPhotoRecord } from '@/lib/capturedPhotos';

function CloudBadge() {
  return (
    <View style={styles.cloudBadge} accessibilityLabel="클라우드에 백업됨">
      <Icon name="cloud" size={12} color="#fff" />
    </View>
  );
}

export function PhotosTab({
  items,
  onOpen,
  onLongPress,
  trailing,
  initialLoading,
  loadingMore,
}: GridSubViewProps<CapturedPhotoRecord>) {
  return (
    <MediaGrid
      items={items}
      empty={{ icon: 'camera', label: '아직 촬영한 사진이 없어요' }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      keyExtractor={(photo) => photo.id}
      renderItem={(photo) => {
        const uri = resolvePhotoUri(photo);
        const label = photo.presetName ? { title: photo.presetName } : undefined;
        return (
          <MediaCard
            style={styles.slot}
            thumbnail={uri ?? undefined}
            aspectRatio={3 / 4}
            variant="overlay"
            label={label}
            topRight={photo.serverId ? <CloudBadge /> : null}
            onPress={() => onOpen(photo)}
            onLongPress={onLongPress ? () => onLongPress(photo) : undefined}
          />
        );
      }}
      trailing={trailing}
    />
  );
}

const styles = StyleSheet.create({
  slot: { width: '31%' },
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
