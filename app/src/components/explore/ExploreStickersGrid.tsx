// 탐색 스티커 그리드. useExploreGrid가 round-robin으로 분배한
// assetColumns(FrameSummary 호환 변환본)와 raw AssetItem 역참조 맵을
// 받아 각 카드를 MediaCard로 렌더한다. 1:1 square + contain fit은
// 투명 PNG 스티커의 시각 일관성을 위한 것.
//
// 시그니처가 mypage 4탭(GridSubViewProps<T>)과 다른 이유는
// ExploreFramesGrid와 동일하다 — explore의 컬럼 분배 도메인 특성.

import React from 'react';
import { StyleSheet, View } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { MediaCard } from '@/components/media/MediaCard';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Spacing } from '@/constants/theme';
import type { AssetItem } from '@/online';

type Props = {
  columns: FrameSummary[][];
  /** asset 진입 시 raw AssetItem이 필요하므로 id → AssetItem 역참조. */
  assetById: Map<string, AssetItem>;
  onOpenAsset: (asset: AssetItem) => void;
};

export function ExploreStickersGrid({ columns, assetById, onOpenAsset }: Props) {
  return (
    <View style={styles.row}>
      {columns.map((col, ci) => (
        <View key={ci} style={styles.column}>
          {col.map((s) => {
            const raw = assetById.get(s.id);
            if (!raw) return null;
            return (
              <MediaCard
                key={s.id}
                thumbnail={s.thumbnail}
                aspectRatio={1}
                contentFit="contain"
                variant="card"
                label={{ title: s.title, subtitle: s.author || undefined }}
                fallback={
                  <PhotoPlaceholder
                    w="100%"
                    h={0}
                    tone={s.tone}
                    radius={0}
                    label={s.layout}
                  />
                }
                onPress={() => onOpenAsset(raw)}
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
