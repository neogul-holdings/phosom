// 홈 화면의 마스코트 퀵액션 카드.
//
// 웹 HomeView의 마스코트 그라데이션 카드를 본뜬 RN 버전. 좌측 텍스트
// + 우측 마스코트 PNG가 둥둥 떠다니며(Reanimated 무한 반복), 카드
// 전체를 누르면 에디터로 이동한다.
//
// 모션: y = 0 → -4 → 0, rotate = 0 → 5 → 0, 3초 주기. 웹과 동일 의도.
// 화면이 unfocus되어도 RN의 Reanimated worklet은 백그라운드에서 자동
// 정지되지 않으므로, 사용자가 다른 탭에 있을 때도 cycle은 계속 돈다.
// 가벼운 transform 두 개라 비용은 무시 가능.

import { Image as ExpoImage } from 'expo-image';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  onPress: () => void;
};

const MASCOT = require('@/assets/images/phosom_mascot.png');

export function MascotCard({ onPress }: Props) {
  const offset = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    offset.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    tilt.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [offset, tilt]);

  const mascotStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }, { rotate: `${tilt.value}deg` }],
  }));

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.text}>
        <Text style={styles.title}>나만의 특별한 네컷,{'\n'}지금 바로 만들어보세요!</Text>
        <Text style={styles.cta}>제작 시작하기 →</Text>
      </View>
      <Animated.View style={[styles.mascotWrap, mascotStyle]}>
        <ExpoImage source={MASCOT} style={styles.mascot} contentFit="contain" />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.five,
    height: 128,
    borderRadius: Radii.xxl,
    backgroundColor: ThemeA.peach,
    borderWidth: 1,
    borderColor: ThemeA.line,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  text: {
    flex: 1,
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: ThemeA.ink,
    lineHeight: 21,
    letterSpacing: -0.3,
  },
  cta: {
    fontSize: 12,
    fontWeight: '800',
    color: ThemeA.ink2,
  },
  mascotWrap: {
    width: 96,
    height: 96,
  },
  mascot: { width: '100%', height: '100%' },
});
