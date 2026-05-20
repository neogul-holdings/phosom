// Wraps an editor element with a pan gesture for moving.
//
// Layout lives on a plain View (static left/top/width/height) so Yoga
// measures synchronously; this is important because children use percent
// sizing. Rotation lives on an inner Animated.View so the canvas-level
// rotation handle can drive it on the UI thread via a shared value.
//
// Pan commits on every gesture update (not on release) so the canvas-
// level corner handles and rotation handle stay glued to the element
// during a drag instead of snapping forward only on release. The cost
// is O(frames) setStates during an active gesture — fine for a single
// selected element. Resize is handled by the corner handles; pinch and
// rotate gestures on the element itself are intentionally disabled so
// that two-finger gestures on the canvas are consumed by the viewport
// (pan + zoom).

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue } from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';
import type { Point } from './hitTest';

export type EditableTransform = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
};

type Props = {
  transform: EditableTransform;
  selected?: boolean;
  locked?: boolean;
  /**
   * Fired on tap. Carries the tap point in this element's local box space
   * (Pressable locationX/Y) so the canvas can hit-test the full stack of
   * overlapping elements and cycle selection — see {@link hitTest}.
   */
  onSelect?: (localPoint: Point) => void;
  onChange?: (t: EditableTransform) => void;
  /**
   * Fired when the pan gesture activates. Pair with {@link onChangeEnd} to
   * bracket every onChange call between them into a single undo entry —
   * the editor wraps these in a usePresetHistory session.
   */
  onChangeStart?: () => void;
  /** Fired on gesture end / cancel / fail. Idempotent: safe to call twice. */
  onChangeEnd?: () => void;
  children: React.ReactNode;
};

export function EditableElement({
  transform,
  selected = false,
  locked = false,
  onSelect,
  onChange,
  onChangeStart,
  onChangeEnd,
  children,
}: Props) {
  // Gesture-start snapshots. Stored as shared values so they're readable
  // from worklets without any JS-thread ref plumbing.
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const emit = (t: EditableTransform) => onChange?.(t);
  const begin = () => onChangeStart?.();
  const end = () => onChangeEnd?.();

  const pan = Gesture.Pan()
    .enabled(!locked && selected)
    .onStart(() => {
      startX.value = transform.x;
      startY.value = transform.y;
      runOnJS(begin)();
    })
    .onUpdate((e) => {
      runOnJS(emit)({
        x: startX.value + e.translationX,
        y: startY.value + e.translationY,
        width: transform.width,
        height: transform.height,
        rotation: transform.rotation,
      });
    })
    .onFinalize(() => {
      runOnJS(end)();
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
      <GestureDetector gesture={pan}>
        <View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ rotate: `${transform.rotation}deg` }] },
          ]}>
          <Pressable
            onPress={(e) => {
              if (locked) return;
              const { locationX, locationY } = e.nativeEvent;
              onSelect?.({ x: locationX, y: locationY });
            }}
            style={StyleSheet.absoluteFill}>
            {children}
            {selected && <SelectionFrame />}
          </Pressable>
        </View>
      </GestureDetector>
    </View>
  );
}

function SelectionFrame() {
  // Thin accent border around the element. The corner dots and rotation
  // handle are rendered at canvas level (ResizeCorner + RotationHandle)
  // so they're interactive and not clipped by the element's bbox.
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
      }}
    />
  );
}
