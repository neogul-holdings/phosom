// Free-form rotation handle rendered at canvas level so it is never
// clipped by the element's bounds.
//
// Commits rotation on every gesture update (same pattern as ResizeCorner),
// so the element tracks the drag in sync with React re-renders.

import React from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue } from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';

const HANDLE_SIZE = 28;
const ARM = 30;

type Props = {
  transform: { x: number; y: number; width: number; height: number; rotation: number };
  canvasAbs: { x: number; y: number };
  onChange: (newRotation: number) => void;
  /**
   * Fired when the pan gesture activates. Pair with {@link onChangeEnd}
   * to bracket the entire rotation drag into one undo entry.
   */
  onChangeStart?: () => void;
  /** Fired on gesture end / cancel / fail. Idempotent. */
  onChangeEnd?: () => void;
};

export function RotationHandle({ transform, canvasAbs, onChange, onChangeStart, onChangeEnd }: Props) {
  const begin = () => onChangeStart?.();
  const end = () => onChangeEnd?.();
  const armLength = transform.height / 2 + ARM;
  const startAngle = useSharedValue(0);
  const startRot = useSharedValue(0);

  const r = (transform.rotation * Math.PI) / 180;
  const cx = transform.x + transform.width / 2;
  const cy = transform.y + transform.height / 2;

  // Handle dot position
  const handleX = cx + Math.sin(r) * armLength - HANDLE_SIZE / 2;
  const handleY = cy - Math.cos(r) * armLength - HANDLE_SIZE / 2;

  // Stem line: from element edge to handle base
  const innerR = transform.height / 2;
  const outerR = armLength - HANDLE_SIZE / 2;
  const innerX = cx + Math.sin(r) * innerR;
  const innerY = cy - Math.cos(r) * innerR;
  const outerX = cx + Math.sin(r) * outerR;
  const outerY = cy - Math.cos(r) * outerR;
  const midX = (innerX + outerX) / 2;
  const midY = (innerY + outerY) / 2;
  const stemLen = Math.hypot(outerX - innerX, outerY - innerY);

  const pan = Gesture.Pan()
    .minDistance(4)
    .onStart((e) => {
      const absCx = canvasAbs.x + cx;
      const absCy = canvasAbs.y + cy;
      startAngle.value = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      startRot.value = transform.rotation;
      runOnJS(begin)();
    })
    .onUpdate((e) => {
      const absCx = canvasAbs.x + cx;
      const absCy = canvasAbs.y + cy;
      const a = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      const deltaDeg = ((a - startAngle.value) * 180) / Math.PI;
      runOnJS(onChange)(startRot.value + deltaDeg);
    })
    .onFinalize(() => {
      runOnJS(end)();
    });

  return (
    <>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: midX - 0.5,
          top: midY - stemLen / 2,
          width: 1,
          height: stemLen,
          backgroundColor: ThemeA.accent,
          transform: [{ rotate: `${transform.rotation}deg` }],
        }}
      />
      <GestureDetector gesture={pan}>
        <Animated.View
          hitSlop={12}
          style={{
            position: 'absolute',
            left: handleX,
            top: handleY,
            width: HANDLE_SIZE,
            height: HANDLE_SIZE,
            borderRadius: HANDLE_SIZE / 2,
            backgroundColor: ThemeA.accent,
            borderWidth: 2,
            borderColor: '#fff',
          }}
        />
      </GestureDetector>
    </>
  );
}
