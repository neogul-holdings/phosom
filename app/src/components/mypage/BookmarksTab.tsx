import { router } from 'expo-router';
import React from 'react';

import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';
import type { BookmarkedFrame } from '@/lib/bookmarkedFrames';

type Props = {
  bookmarks: BookmarkedFrame[];
  onPress: (bookmark: BookmarkedFrame) => void;
};

export function BookmarksTab({ bookmarks, onPress }: Props) {
  if (bookmarks.length === 0) {
    return (
      <EmptyState
        icon="bookmark"
        label="아직 책갈피한 프레임이 없어요"
        action={{
          label: '프레임 둘러보기',
          onPress: () => router.push('/(tabs)/explore'),
        }}
      />
    );
  }
  return (
    <>
      {bookmarks.map((bm) => (
        <GridTile
          key={`${bm.record.kind}:${bm.record.presetId}`}
          name={bm.name}
          thumbnailUri={bm.thumbnailUri}
          onPress={() => onPress(bm)}
        />
      ))}
    </>
  );
}
