// Single toast banner. Slides up from the bottom on mount and back
// down on unmount; the provider re-keys on each new toast so the
// enter animation fires per message.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

import type { ToastKind } from './types';

type Props = {
  message: string;
  kind: ToastKind;
};

const KIND_STYLES: Record<ToastKind, { bg: string; text: string }> = {
  info: { bg: ThemeA.ink, text: '#fff' },
  success: { bg: ThemeA.sageDeep, text: '#fff' },
  error: { bg: ThemeA.danger, text: '#fff' },
};

export function Toast({ message, kind }: Props) {
  const insets = useSafeAreaInsets();
  const palette = KIND_STYLES[kind];
  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(180)}
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 12) + 80 }]}>
      <View style={[styles.toast, { backgroundColor: palette.bg }]}>
        <Text style={[styles.text, { color: palette.text }]} numberOfLines={3}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.five,
  },
  toast: {
    paddingVertical: 10,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.pill,
    maxWidth: 360,
    shadowColor: ThemeA.shadow,
    shadowOpacity: 1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
