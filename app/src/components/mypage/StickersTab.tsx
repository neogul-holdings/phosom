// 마이페이지 내 스티커 탭. 본인이 등록한 server-side asset(PUBLIC +
// PRIVATE 모두)을 그리드로 보여준다. 6 그리드 통일에서 MediaCard +
// MediaGrid로 마이그레이션 — 스티커는 투명 PNG라 cover-fit이 어울리지
// 않아 `contentFit="contain"` + `aspectRatio={1}` 슬롯을 사용한다.
// PRIVATE 배지는 MediaCard.topRight 슬롯으로 주입.
//
// 진입: tile tap → /asset-detail. 길게 누르면 삭제 확인 → 상위가
// deleteAsset + 목록 mutate를 처리한다.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import { ThemeA } from '@/constants/theme';
import type { AssetItem } from '@/online';

type Props = {
  assets: AssetItem[];
  onPress: (asset: AssetItem) => void;
  onLongPress: (asset: AssetItem) => void;
};

function PrivateBadge() {
  return (
    <View style={styles.privateBadge} accessibilityLabel="비공개 스티커">
      <Text style={styles.privateBadgeText}>비공개</Text>
    </View>
  );
}

export function StickersTab({ assets, onPress, onLongPress }: Props) {
  return (
    <MediaGrid
      items={assets}
      empty={{ icon: 'sticker', label: '아직 만든 스티커가 없어요' }}
      keyExtractor={(asset) => asset.id}
      renderItem={(asset) => (
        <MediaCard
          style={styles.slot}
          thumbnailUri={asset.imageUrl}
          aspectRatio={1}
          contentFit="contain"
          variant="overlay"
          label={{ title: asset.title || '스티커' }}
          topRight={asset.isPublic === 'PRIVATE' ? <PrivateBadge /> : null}
          onPress={() => onPress(asset)}
          onLongPress={() => onLongPress(asset)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  slot: { width: '31%' },
  privateBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  privateBadgeText: { color: '#fff', fontSize: 8, fontWeight: '700' },
});
