// 마이페이지 좋아요 탭. 서버 GET /users/me/likes/frames 결과를
// useInfiniteFrameQuery(liked:*)로 가져와 그리드로 표시한다. 6 그리드
// 통일에서 MediaCard + MediaGrid로 마이그레이션 — empty 상태는 빈
// 그리드를 보여주는 대신 "프레임 둘러보기" CTA로 탐색 탭에 진입할 수
// 있게 EmptyState의 action을 그대로 활용한다.

import { router } from 'expo-router';
import React from 'react';
import { StyleSheet } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { Frame } from '@/online';

type Props = {
  likedFrames: Frame[];
  onPress: (frame: Frame) => void;
};

export function LikesTab({ likedFrames, onPress }: Props) {
  return (
    <MediaGrid
      items={likedFrames}
      empty={{
        icon: 'heart',
        label: '아직 좋아요한 프레임이 없어요',
        action: {
          label: '프레임 둘러보기',
          onPress: () => router.push('/(tabs)/explore'),
        },
      }}
      keyExtractor={(frame) => frame.id}
      renderItem={(frame) => (
        <MediaCard
          style={styles.slot}
          thumbnailUri={frame.thumbnailUrl}
          aspectRatio={3 / 4}
          variant="overlay"
          label={{ title: frame.name }}
          onPress={() => onPress(frame)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  slot: { width: '31%' },
});
