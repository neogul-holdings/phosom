// 마이페이지 내 스티커 탭. 6 그리드 통일에서 GridSubViewProps<AssetItem>
// 시그니처로 정렬. 스티커는 투명 PNG라 `contentFit="contain"` +
// `aspectRatio={1}` 슬롯을 사용하고, PRIVATE 자산은 MediaCard.topRight
// 슬롯에 비공개 배지를 주입한다.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MediaCard } from '@/components/media/MediaCard';
import { MediaGrid } from '@/components/media/MediaGrid';
import type { GridSubViewProps } from '@/components/media/GridSubViewProps';
import { ThemeA } from '@/constants/theme';
import type { AssetItem } from '@/online';

function PrivateBadge() {
  return (
    <View style={styles.privateBadge} accessibilityLabel="비공개 스티커">
      <Text style={styles.privateBadgeText}>비공개</Text>
    </View>
  );
}

export function StickersTab({
  items,
  onOpen,
  onLongPress,
  trailing,
  initialLoading,
  loadingMore,
}: GridSubViewProps<AssetItem>) {
  return (
    <MediaGrid
      items={items}
      empty={{ icon: 'sticker', label: '아직 만든 스티커가 없어요' }}
      initialLoading={initialLoading}
      loadingMore={loadingMore}
      keyExtractor={(asset) => asset.id}
      renderItem={(asset) => (
        <MediaCard
          style={styles.slot}
          thumbnail={asset.imageUrl}
          aspectRatio={1}
          contentFit="contain"
          variant="overlay"
          label={{ title: asset.title || '스티커' }}
          topRight={asset.isPublic === 'PRIVATE' ? <PrivateBadge /> : null}
          onPress={() => onOpen(asset)}
          onLongPress={onLongPress ? () => onLongPress(asset) : undefined}
        />
      )}
      trailing={trailing}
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
