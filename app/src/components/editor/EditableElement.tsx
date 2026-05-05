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
  onSelect?: () => void;
  /** Tapping a selected element invokes this; non-selected taps select first. */
  onEnterEdit?: () => void;
  onChange?: (t: EditableTransform) => void;
  /**
   * Fired when the pan gesture activates. Pair with {@link onChangeEnd} to
   * batch every onChange call between them into a single undo entry — see
   * usePresetHistory's pushHistory + replacePreset pattern.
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
  onEnterEdit,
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
            onPress={() => {
              if (locked) return;
              if (selected && onEnterEdit) onEnterEdit();
              else onSelect?.();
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
