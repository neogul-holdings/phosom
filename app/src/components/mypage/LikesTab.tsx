// 마이페이지 좋아요 탭. 6 그리드 통일에서 GridSubViewProps<Frame>
// 시그니처로 정렬. 빈 상태에서 "프레임 둘러보기" CTA를 제공해 탐색
// 탭으로 진입하게 한다 — 다른 탭은 단순 빈 상태이지만 좋아요 탭만
// read-only라 사용자가 빠져나갈 길을 명시한다.

import { router } from 'expo-router';
import React from 'react';
import { StyleSheet } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import type { Frame } from '@/online';

export function LikesTab({
  items,
  onOpen,
  onLongPress,
  trailing,
  initialLoading,
  loadingMore,
}: GridSubViewProps<Frame>) {
  return (
    <MediaGrid
      items={items}
      empty={{
        icon: 'heart',
        label: '아직 좋아요한 프레임이 없어요',
        action: {
          label: '프레임 둘러보기',
          onPress: () => router.push('/(tabs)/explore'),
        },
      }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      keyExtractor={(frame) => frame.id}
      renderItem={(frame) => (
        <MediaCard
          style={styles.slot}
          thumbnail={frame.thumbnailUrl}
          aspectRatio={3 / 4}
          variant="overlay"
          label={{ title: frame.name }}
          onPress={() => onOpen(frame)}
          onLongPress={onLongPress ? () => onLongPress(frame) : undefined}
        />
      )}
      trailing={trailing}
    />
  );
}

const styles = StyleSheet.create({
  slot: { width: '31%' },
});
