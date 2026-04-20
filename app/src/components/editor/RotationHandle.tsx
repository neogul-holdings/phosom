// Free-form rotation handle rendered at canvas level (not inside the
// element) so it never gets clipped by its parent bounds.
//
// Drag behaviour: on each pointer move we compute the angle between the
// element's absolute-screen center and the finger, and apply the delta to
// a shared rotation value. The selected EditableElement reads the same
// shared value so it rotates in sync during the drag. On release we
// commit the new absolute rotation to the preset via onCommit.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';

const HANDLE_SIZE = 28;
const ARM = 30; // distance from element top edge to the handle center

type Props = {
  /** Element transform in canvas-scaled screen pixels. */
  transform: { x: number; y: number; width: number; height: number; rotation: number };
  /** Canvas' absolute position on the window, for computing finger angle. */
  canvasAbs: { x: number; y: number };
  /** Live rotation delta in degrees; read by the element for in-sync rotation. */
  delta: SharedValue<number>;
  /** Called on release with the new absolute rotation (degrees). */
  onCommit: (newRotation: number) => void;
};

export function RotationHandle({ transform, canvasAbs, delta, onCommit }: Props) {
  // Distance from element center to handle along the element's "up" vector.
  const armLength = transform.height / 2 + ARM;

  const startAngle = useSharedValue(0);
  const startRot = useSharedValue(transform.rotation);

  const handleStyle = useAnimatedStyle(() => {
    const r = ((transform.rotation + delta.value) * Math.PI) / 180;
    const cx = transform.x + transform.width / 2;
    const cy = transform.y + transform.height / 2;
    return {
      position: 'absolute',
      left: cx + Math.sin(r) * armLength - HANDLE_SIZE / 2,
      top: cy - Math.cos(r) * armLength - HANDLE_SIZE / 2,
    };
  });

  // Stem connects the element's top edge to the handle.
  const stemStyle = useAnimatedStyle(() => {
    const r = ((transform.rotation + delta.value) * Math.PI) / 180;
    const cx = transform.x + transform.width / 2;
    const cy = transform.y + transform.height / 2;
    const innerR = transform.height / 2; // element edge
    const outerR = armLength - HANDLE_SIZE / 2;
    const innerX = cx + Math.sin(r) * innerR;
    const innerY = cy - Math.cos(r) * innerR;
    const outerX = cx + Math.sin(r) * outerR;
    const outerY = cy - Math.cos(r) * outerR;
    const midX = (innerX + outerX) / 2;
    const midY = (innerY + outerY) / 2;
    const len = Math.hypot(outerX - innerX, outerY - innerY);
    return {
      position: 'absolute',
      left: midX - 0.5,
      top: midY - len / 2,
      width: 1,
      height: len,
      transform: [{ rotate: `${transform.rotation + delta.value}deg` }],
    };
  });

  const pan = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      const absCx = canvasAbs.x + transform.x + transform.width / 2;
      const absCy = canvasAbs.y + transform.y + transform.height / 2;
      startAngle.value = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      startRot.value = transform.rotation;
    })
    .onUpdate((e) => {
      const absCx = canvasAbs.x + transform.x + transform.width / 2;
      const absCy = canvasAbs.y + transform.y + transform.height / 2;
      const a = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      delta.value = ((a - startAngle.value) * 180) / Math.PI;
    })
    .onEnd(() => {
      const newRot = startRot.value + delta.value;
      runOnJS(onCommit)(newRot);
    });

  return (
    <>
      <Animated.View pointerEvents="none" style={[stemStyle, { backgroundColor: ThemeA.accent }]} />
      <GestureDetector gesture={pan}>
        <Animated.View
          hitSlop={12}
          style={[
            handleStyle,
            {
              width: HANDLE_SIZE,
              height: HANDLE_SIZE,
              borderRadius: HANDLE_SIZE / 2,
              backgroundColor: ThemeA.accent,
              borderWidth: 2,
              borderColor: '#fff',
            },
          ]}
        />
      </GestureDetector>
    </>
  );
}
