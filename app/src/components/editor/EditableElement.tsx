// Wraps an editor element with pan/pinch/rotate gestures.
//
// Layout lives on a plain View so Yoga measures width/height synchronously
// on mount — this is critical because children use percentage sizing.
// Gestures drive an inner Animated.View via transform deltas (translate/
// scale/rotate) on the UI thread for 60fps dragging. On gesture end we
// commit the deltas into the persisted transform and reset them.

import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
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
  /** Minimum bbox size in screen pixels. */
  minSize?: number;
  selected?: boolean;
  locked?: boolean;
  onSelect?: () => void;
  onChange?: (t: EditableTransform) => void;
  /**
   * Live rotation override (degrees) driven by the canvas-level handle.
   * When non-null, replaces transform.rotation on the UI thread so the
   * element tracks the drag in real time. When null, the element uses
   * its committed transform.rotation prop.
   */
  externalRotation?: SharedValue<number | null>;
  children: React.ReactNode;
};

export function EditableElement({
  transform,
  selected = false,
  locked = false,
  minSize = 24,
  onSelect,
  onChange,
  externalRotation,
  children,
}: Props) {
  // Deltas accumulated during an active gesture; committed on release.
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const ds = useSharedValue(1);
  const dr = useSharedValue(0);

  useEffect(() => {
    // Reset deltas whenever the committed transform changes from outside.
    dx.value = 0;
    dy.value = 0;
    ds.value = 1;
    dr.value = 0;
  }, [transform.x, transform.y, transform.width, transform.height, transform.rotation]);

  const commit = (t: EditableTransform) => onChange?.(t);

  const pan = Gesture.Pan()
    .enabled(!locked && selected)
    .onUpdate((e) => {
      dx.value = e.translationX;
      dy.value = e.translationY;
    })
    .onEnd(() => {
      runOnJS(commit)({
        x: transform.x + dx.value,
        y: transform.y + dy.value,
        width: transform.width,
        height: transform.height,
        rotation: transform.rotation,
      });
    });

  const pinch = Gesture.Pinch()
    .enabled(!locked && selected)
    .onUpdate((e) => {
      const minScale = Math.max(0.2, minSize / Math.max(1, transform.width));
      ds.value = Math.max(minScale, e.scale);
    })
    .onEnd(() => {
      const s = ds.value;
      const newW = transform.width * s;
      const newH = transform.height * s;
      // Keep center fixed.
      const cx = transform.x + transform.width / 2;
      const cy = transform.y + transform.height / 2;
      runOnJS(commit)({
        x: cx - newW / 2,
        y: cy - newH / 2,
        width: newW,
        height: newH,
        rotation: transform.rotation,
      });
    });

  const rotate = Gesture.Rotation()
    .enabled(!locked && selected)
    .onUpdate((e) => {
      dr.value = (e.rotation * 180) / Math.PI;
    })
    .onEnd(() => {
      runOnJS(commit)({
        x: transform.x,
        y: transform.y,
        width: transform.width,
        height: transform.height,
        rotation: transform.rotation + dr.value,
      });
    });

  const composed = Gesture.Simultaneous(pan, Gesture.Simultaneous(pinch, rotate));

  const animatedStyle = useAnimatedStyle(() => {
    const live = externalRotation?.value;
    const baseRot = live != null ? live : transform.rotation;
    return {
      transform: [
        { translateX: dx.value },
        { translateY: dy.value },
        { rotate: `${baseRot + dr.value}deg` },
        { scale: ds.value },
      ],
    };
  });

  return (
    <View
      collapsable={false}
      style={{
        position: 'absolute',
        left: transform.x,
        top: transform.y,
        width: transform.width,
        height: transform.height,
      }}>
      <GestureDetector gesture={composed}>
        <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
          <Pressable
            onPress={() => !locked && onSelect?.()}
            style={StyleSheet.absoluteFill}>
            {children}
            {selected && <SelectionOverlay />}
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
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
