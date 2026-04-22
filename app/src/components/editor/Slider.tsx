import React, { useRef, useState } from 'react';
import { PanResponder, View, ViewStyle } from 'react-native';

import { ThemeA } from '@/constants/theme';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  style?: ViewStyle;
};

// Minimal PanResponder-based horizontal slider. Avoids pulling in
// @react-native-community/slider for a single control — the editor already
// has gesture-heavy views and built-in PanResponder is enough here.
export function Slider({ value, min, max, onChange, style }: Props) {
  const viewRef = useRef<View>(null);
  const absX = useRef(0);
  const [width, setWidth] = useState(0);

  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const update = (pageX: number) => {
    if (width === 0) return;
    const r = Math.max(0, Math.min(1, (pageX - absX.current) / width));
    onChange(min + r * (max - min));
  };

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      // Re-measure in case the parent has laid out since onLayout fired.
      viewRef.current?.measureInWindow((x) => {
        absX.current = x;
      });
      update(e.nativeEvent.pageX);
    },
    onPanResponderMove: (e) => update(e.nativeEvent.pageX),
  });

  const thumbSize = 18;
  const thumbLeft = Math.max(0, Math.min(width - thumbSize, width * ratio - thumbSize / 2));

  return (
    <View
      ref={viewRef}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        viewRef.current?.measureInWindow((x) => {
          absX.current = x;
        });
      }}
      {...panResponder.panHandlers}
      style={[{ height: 28, justifyContent: 'center' }, style]}>
      <View
        style={{
          height: 3,
          borderRadius: 2,
          backgroundColor: ThemeA.line,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 0,
          width: Math.max(0, width * ratio),
          height: 3,
          borderRadius: 2,
          backgroundColor: ThemeA.accent,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: thumbLeft,
          width: thumbSize,
          height: thumbSize,
          borderRadius: thumbSize / 2,
          backgroundColor: ThemeA.ink,
          borderWidth: 2,
          borderColor: ThemeA.bg,
        }}
      />
    </View>
  );
}
