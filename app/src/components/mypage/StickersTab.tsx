// 마이페이지 '내 스티커' 탭. 본인이 등록한 server-side asset(PUBLIC +
// PRIVATE 모두) 그리드를 보여준다. FramesTab과 유사 패턴이지만
// 스티커는 보통 투명 PNG라 GridTile의 cover-fit이 어울리지 않아 자체
// tile을 인라인으로 둔다(square + contentFit=contain).
//
// 진입: tile tap → /asset-detail. 길게 누르면 삭제 확인 → 상위가
// deleteAsset + 목록 mutate를 처리한다.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/mypage/EmptyState';
import { Radii, ThemeA } from '@/constants/theme';
import type { AssetItem } from '@/online';

type Props = {
  assets: AssetItem[];
  onPress: (asset: AssetItem) => void;
  onLongPress: (asset: AssetItem) => void;
};

export function StickersTab({ assets, onPress, onLongPress }: Props) {
  if (assets.length === 0) {
    return <EmptyState icon="sticker" label="아직 만든 스티커가 없어요" />;
  }
  return (
    <>
      {assets.map((asset) => (
        <Pressable
          key={asset.id}
          onPress={() => onPress(asset)}
          onLongPress={() => onLongPress(asset)}
          style={styles.tile}>
          <View style={styles.imageBox}>
            <ExpoImage
              source={{ uri: asset.imageUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="contain"
            />
          </View>
          <View style={styles.label}>
            <Text style={styles.labelText} numberOfLines={1}>
              {asset.title || '스티커'}
            </Text>
            {asset.isPublic === 'PRIVATE' && (
              <View style={styles.privateBadge}>
                <Text style={styles.privateBadgeText}>비공개</Text>
              </View>
            )}
          </View>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    padding: 8,
  },
  imageBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: 'rgba(43,36,24,0.55)',
  },
  labelText: { color: '#fff', fontSize: 10, fontWeight: '600', flex: 1 },
  privateBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 4,
  },
  privateBadgeText: { color: '#fff', fontSize: 8, fontWeight: '700' },
});
