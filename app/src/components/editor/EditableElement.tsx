// Wraps an editor element with pan/pinch/rotate gestures.
//
// Layout lives on a plain View (static left/top/width/height) so Yoga
// measures synchronously; this is important because children use percent
// sizing. Rotation lives on an inner Animated.View so the canvas-level
// rotation handle can drive it on the UI thread via a shared value.
//
// Pan and pinch commit on every gesture update (not on release). That
// keeps the transform prop exactly in sync with the on-screen position,
// which in turn keeps the canvas-level corner handles and rotation
// handle glued to the element during a drag instead of snapping forward
// only on release. The cost is O(frames) setStates during an active
// gesture — fine for a single selected element.

import React from 'react';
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
  minSize?: number;
  selected?: boolean;
  locked?: boolean;
  onSelect?: () => void;
  onChange?: (t: EditableTransform) => void;
  /**
   * Live rotation override (degrees). When non-null the element renders
   * at this rotation instead of transform.rotation — used by the canvas-
   * level rotation handle so the element tracks the drag smoothly.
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
  // Gesture-start snapshots. Stored as shared values so they're readable
  // from worklets without any JS-thread ref plumbing.
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startW = useSharedValue(0);
  const startH = useSharedValue(0);
  const startRot = useSharedValue(0);

  const emit = (t: EditableTransform) => onChange?.(t);

  const pan = Gesture.Pan()
    .enabled(!locked && selected)
    .onStart(() => {
      startX.value = transform.x;
      startY.value = transform.y;
    })
    .onUpdate((e) => {
      runOnJS(emit)({
        x: startX.value + e.translationX,
        y: startY.value + e.translationY,
        width: transform.width,
        height: transform.height,
        rotation: transform.rotation,
      });
    });

  const pinch = Gesture.Pinch()
    .enabled(!locked && selected)
    .onStart(() => {
      startX.value = transform.x;
      startY.value = transform.y;
      startW.value = transform.width;
      startH.value = transform.height;
    })
    .onUpdate((e) => {
      const s = Math.max(0.2, e.scale);
      const newW = Math.max(minSize, startW.value * s);
      const newH = Math.max(minSize, startH.value * s);
      const cx = startX.value + startW.value / 2;
      const cy = startY.value + startH.value / 2;
      runOnJS(emit)({
        x: cx - newW / 2,
        y: cy - newH / 2,
        width: newW,
        height: newH,
        rotation: transform.rotation,
      });
    });

  const rotate = Gesture.Rotation()
    .enabled(!locked && selected)
    .onStart(() => {
      startRot.value = transform.rotation;
    })
    .onUpdate((e) => {
      runOnJS(emit)({
        x: transform.x,
        y: transform.y,
        width: transform.width,
        height: transform.height,
        rotation: startRot.value + (e.rotation * 180) / Math.PI,
      });
    });

  const composed = Gesture.Simultaneous(pan, Gesture.Simultaneous(pinch, rotate));

  const animatedStyle = useAnimatedStyle(() => {
    const live = externalRotation?.value;
    const rot = live != null ? live : transform.rotation;
    return {
      transform: [{ rotate: `${rot}deg` }],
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
            {selected && <SelectionFrame />}
          </Pressable>
        </Animated.View>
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
