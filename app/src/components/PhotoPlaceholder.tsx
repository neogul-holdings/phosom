import React from 'react';
import { View, Text, StyleSheet, DimensionValue } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { TonePairs, Tone } from '@/constants/theme';

type Props = {
  w?: DimensionValue;
  h?: DimensionValue;
  label?: string;
  radius?: number;
  tone?: Tone;
  style?: any;
};

export function PhotoPlaceholder({
  w = '100%',
  h = '100%',
  label,
  radius = 12,
  tone = 'peach',
  style,
}: Props) {
  const [a, b] = TonePairs[tone] ?? TonePairs.peach;
  return (
    <View
      style={[
        { width: w as any, height: h as any, borderRadius: radius, overflow: 'hidden', backgroundColor: a },
        style,
      ]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="stripes" patternUnits="userSpaceOnUse" width={20} height={20} patternTransform="rotate(135)">
            <Rect width={10} height={20} fill={a} />
            <Rect x={10} width={10} height={20} fill={b} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#stripes)" />
      </Svg>
      {!!label && (
        <View style={styles.labelWrap}>
          <Text style={styles.labelText}>{label}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labelWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -40 }, { translateY: -10 }],
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 4,
  },
  labelText: {
    fontSize: 10,
    color: 'rgba(0,0,0,0.5)',
    fontFamily: 'monospace',
    textAlign: 'center',
  },
});
