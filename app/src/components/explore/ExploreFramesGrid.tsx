// 탐색 프레임 그리드. useExploreGrid가 미리 분배한 frameColumns
// (좌/우 두 컬럼의 masonry 균형 분배)를 받아 각 카드를 MediaCard로
// 렌더한다. 카드의 가변 높이(tall ? 280 : 170)와 PhotoPlaceholder
// fallback이 이 도메인의 특성.
//
// 시그니처가 mypage 4탭(GridSubViewProps<T>)과 다른 이유: explore는
// 마쏘너리 분배를 부모 hook에서 이미 처리해 컬럼 배열로 들어오기
// 때문이다. PR-7~9 화면 골격 통일에서 GridSubViewProps에 layout
// 옵션이 추가되면 시그니처도 정렬할 수 있다.

import React from 'react';
import { StyleSheet, View } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { MediaCard } from '@/components/media/MediaCard';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Spacing } from '@/constants/theme';

type Props = {
  columns: FrameSummary[][];
  /** listing의 likedByMe → openFrameDetail에 전달할 시드. */
  frameLikedById: Map<string, boolean | null>;
  onOpenFrame: (frame: FrameSummary, likedByMe: boolean | null) => void;
};

export function ExploreFramesGrid({ columns, frameLikedById, onOpenFrame }: Props) {
  return (
    <View style={styles.row}>
      {columns.map((col, ci) => (
        <View key={ci} style={styles.column}>
          {col.map((f) => {
            const slotHeight = f.tall ? 280 : 170;
            const likedSeed = f.presetId ? frameLikedById.get(f.presetId) ?? null : null;
            return (
              <MediaCard
                key={f.id}
                thumbnail={f.thumbnail}
                height={slotHeight}
                variant="card"
                label={{ title: f.title, subtitle: f.author || undefined }}
                fallback={
                  <PhotoPlaceholder
                    w="100%"
                    h={slotHeight}
                    tone={f.tone}
                    radius={0}
                    label={f.layout}
                  />
                }
                onPress={() => onOpenFrame(f, likedSeed)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 },
  column: { flex: 1, gap: 10 },
});
