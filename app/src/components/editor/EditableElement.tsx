// Wraps an editor element with pan/pinch/rotate gestures.
// Transforms live on shared values for 60fps dragging, then commit to the
// parent's state on gesture end so the operations JSON stays the source of
// truth.

import React, { useEffect } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  runOnJS,
} from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';

export type EditableTransform = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};

type Props = {
  transform: EditableTransform;
  /** Minimum bbox size in canvas pixels. */
  minSize?: number;
  selected?: boolean;
  locked?: boolean;
  onSelect?: () => void;
  onChange?: (t: EditableTransform) => void;
  children: React.ReactNode;
};

export function EditableElement({
  transform,
  selected = false,
  locked = false,
  minSize = 24,
  onSelect,
  onChange,
  children,
}: Props) {
  const tx = useSharedValue(transform.x);
  const ty = useSharedValue(transform.y);
  const tw = useSharedValue(transform.width);
  const th = useSharedValue(transform.height);
  const tr = useSharedValue(transform.rotation);

  // Sync when external transform updates (e.g. undo, reset, layer change).
  useEffect(() => {
    tx.value = transform.x;
    ty.value = transform.y;
    tw.value = transform.width;
    th.value = transform.height;
    tr.value = transform.rotation;
  }, [transform.x, transform.y, transform.width, transform.height, transform.rotation]);

  const commit = (t: EditableTransform) => onChange?.(t);

  const pan = Gesture.Pan()
    .enabled(!locked && selected)
    .onStart(() => {})
    .onUpdate((e) => {
      tx.value = transform.x + e.translationX;
      ty.value = transform.y + e.translationY;
    })
    .onEnd(() => {
      runOnJS(commit)({
        x: tx.value,
        y: ty.value,
        width: tw.value,
        height: th.value,
        rotation: tr.value,
      });
    });

  const pinch = Gesture.Pinch()
    .enabled(!locked && selected)
    .onUpdate((e) => {
      const nextW = Math.max(minSize, transform.width * e.scale);
      const nextH = Math.max(minSize, transform.height * e.scale);
      // Keep center fixed while scaling.
      const centerX = transform.x + transform.width / 2;
      const centerY = transform.y + transform.height / 2;
      tw.value = nextW;
      th.value = nextH;
      tx.value = centerX - nextW / 2;
      ty.value = centerY - nextH / 2;
    })
    .onEnd(() => {
      runOnJS(commit)({
        x: tx.value,
        y: ty.value,
        width: tw.value,
        height: th.value,
        rotation: tr.value,
      });
    });

  const rotate = Gesture.Rotation()
    .enabled(!locked && selected)
    .onUpdate((e) => {
      tr.value = transform.rotation + (e.rotation * 180) / Math.PI;
    })
    .onEnd(() => {
      runOnJS(commit)({
        x: tx.value,
        y: ty.value,
        width: tw.value,
        height: th.value,
        rotation: tr.value,
      });
    });

  const composed = Gesture.Simultaneous(pan, Gesture.Simultaneous(pinch, rotate));

  const wrapStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: tx.value,
    top: ty.value,
    width: tw.value,
    height: th.value,
    transform: [{ rotate: `${tr.value}deg` }],
  }));

  // Base style holds the layout dimensions for the first RN layout pass.
  // Reanimated's useAnimatedStyle then mutates them on the UI thread for
  // gesture-driven updates without re-rendering. Without the base style,
  // children using '%' resolve against 0×0 on initial mount.
  const baseStyle = {
    position: 'absolute' as const,
    left: transform.x,
    top: transform.y,
    width: transform.width,
    height: transform.height,
  };

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={[baseStyle, wrapStyle]}>
        <Pressable
          onPress={() => !locked && onSelect?.()}
          style={StyleSheet.absoluteFill}>
          {children}
          {selected && <SelectionOverlay />}
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

function SelectionOverlay() {
  const handleStyle = {
    position: 'absolute' as const,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: ThemeA.accent,
  };
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -2,
        top: -2,
        right: -2,
        bottom: -2,
        borderWidth: 2,
        borderColor: ThemeA.accent,
      }}>
      <View style={[handleStyle, { left: -7, top: -7 }]} />
      <View style={[handleStyle, { right: -7, top: -7 }]} />
      <View style={[handleStyle, { left: -7, bottom: -7 }]} />
      <View style={[handleStyle, { right: -7, bottom: -7 }]} />
      {/* rotation handle */}
      <View
        style={{
          ...handleStyle,
          top: -28,
          left: '50%',
          transform: [{ translateX: -6 }],
          backgroundColor: ThemeA.accent,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: -22,
          left: '50%',
          transform: [{ translateX: -0.5 }],
          width: 1,
          height: 18,
          backgroundColor: ThemeA.accent,
        }}
      />
    </View>
  );
}
