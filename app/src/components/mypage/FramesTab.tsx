// 마이페이지 내 프레임 탭. 6 그리드 통일에서 GridSubViewProps<Frame>
// 시그니처로 정렬 — 다른 탭과 같은 모양(items / onOpen / onLongPress /
// trailing / initialLoading? / loadingMore?). 로컬 preset은 trailing
// 슬롯에 호출처가 미리 만든 MediaCard 노드를 전달해 도메인 결합을
// FramesTab 외부(mypage.tsx)에 가둔다.

import React from 'react';
import { StyleSheet } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import type { Frame } from '@/online';

export function FramesTab({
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
      empty={{ icon: 'layers', label: '아직 만든 프레임이 없어요' }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      keyExtractor={(frame) => `server:${frame.id}`}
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
