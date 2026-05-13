// 마이페이지 좋아요 탭. 서버의 GET /users/me/likes/frames 결과를
// useInfiniteFrameQuery(liked:*)로 페이징하여 GridTile 그리드로 렌더한다.
// 로컬 SQLite의 책갈피와 별개로 운영되던 흐름을 통합하면서
// 등장했으며, 비로그인/오프라인 상태는 호출부가 enabled=false로
// 막아 hook이 빈 리스트를 유지한다.

import { router } from 'expo-router';
import React from 'react';

import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';
import type { Frame } from '@/online';

type Props = {
  likedFrames: Frame[];
  onPress: (frame: Frame) => void;
};

export function LikesTab({ likedFrames, onPress }: Props) {
  if (likedFrames.length === 0) {
    return (
      <EmptyState
        icon="heart"
        label="아직 좋아요한 프레임이 없어요"
        action={{
          label: '프레임 둘러보기',
          onPress: () => router.push('/(tabs)/explore'),
        }}
      />
    );
  }
  return (
    <>
      {likedFrames.map((f) => (
        <GridTile
          key={f.id}
          name={f.name}
          thumbnailUri={f.thumbnailUrl}
          onPress={() => onPress(f)}
        />
      ))}
    </>
  );
}
