// 홈 가로 캐러셀의 인기 스티커 카드 (100×100 정사각).
//
// 웹 HomeView의 AssetCard와 같은 모드: 흰 배경에 contain으로 들어가는
// 작은 PNG + 아래 한 줄 타이틀. 좋아요 토글은 노출하지 않는다 — 스티커
// 좋아요는 상세에서 처리하고 홈에선 단순 발견 카드로만 둔다.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, ThemeA } from '@/constants/theme';

const CARD_WIDTH = 100;

type Props = {
  imageUrl: string;
  title: string;
  onPress: () => void;
};

export function AssetMiniCard({ imageUrl, title, onPress }: Props) {
  return (
    <Pressable style={styles.wrap} onPress={onPress}>
      <View style={styles.card}>
        <ExpoImage
          source={{ uri: imageUrl }}
          style={styles.img}
          contentFit="contain"
          transition={120}
        />
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

export function AssetMiniCardSkeleton() {
  return (
    <View style={styles.wrap}>
      <View style={[styles.card, { backgroundColor: ThemeA.bg2 }]} />
      <View style={styles.skelLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: CARD_WIDTH },
  card: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    borderRadius: Radii.xl,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  img: { width: '100%', height: '100%' },
  title: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '800',
    color: ThemeA.ink,
    textAlign: 'center',
  },
  skelLine: {
    marginTop: 8,
    height: 10,
    borderRadius: 5,
    backgroundColor: ThemeA.bg2,
    alignSelf: 'center',
    width: '70%',
  },
});
