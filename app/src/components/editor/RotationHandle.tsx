// Free-form rotation handle rendered at canvas level so it is never
// clipped by the element's bounds.
//
// The handle and the selected element share a nullable live rotation:
//   - null              → idle; both show the committed transform.rotation
//   - number (degrees)  → active drag; both show this exact rotation
//
// On release we runOnJS(onCommit)(live) to update the preset state. We do
// NOT reset live to null in onEnd — the parent's useEffect does that once
// React has rendered the new transform.rotation prop, so the element's
// animated style never sees a mismatched (old rotation, no live) pair.

import React from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';

const HANDLE_SIZE = 28;
const ARM = 30;

type Props = {
  transform: { x: number; y: number; width: number; height: number; rotation: number };
  canvasAbs: { x: number; y: number };
  live: SharedValue<number | null>;
  onCommit: (newRotation: number) => void;
};

export function RotationHandle({ transform, canvasAbs, live, onCommit }: Props) {
  const armLength = transform.height / 2 + ARM;
  const startAngle = useSharedValue(0);

  const handleStyle = useAnimatedStyle(() => {
    const rot = live.value != null ? live.value : transform.rotation;
    const r = (rot * Math.PI) / 180;
    const cx = transform.x + transform.width / 2;
    const cy = transform.y + transform.height / 2;
    return {
      position: 'absolute',
      left: cx + Math.sin(r) * armLength - HANDLE_SIZE / 2,
      top: cy - Math.cos(r) * armLength - HANDLE_SIZE / 2,
    };
  });

  const stemStyle = useAnimatedStyle(() => {
    const rot = live.value != null ? live.value : transform.rotation;
    const r = (rot * Math.PI) / 180;
    const cx = transform.x + transform.width / 2;
    const cy = transform.y + transform.height / 2;
    const innerR = transform.height / 2;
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
      transform: [{ rotate: `${rot}deg` }],
    };
  });

  const pan = Gesture.Pan()
    // Require a small drag before claiming so resting a finger on the
    // handle never steals touches from the element's pinch/pan gestures.
    .minDistance(4)
    .onStart((e) => {
      const absCx = canvasAbs.x + transform.x + transform.width / 2;
      const absCy = canvasAbs.y + transform.y + transform.height / 2;
      startAngle.value = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      live.value = transform.rotation;
    })
    .onUpdate((e) => {
      const absCx = canvasAbs.x + transform.x + transform.width / 2;
      const absCy = canvasAbs.y + transform.y + transform.height / 2;
      const a = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      const deltaDeg = ((a - startAngle.value) * 180) / Math.PI;
      live.value = transform.rotation + deltaDeg;
    })
    .onEnd(() => {
      const final = live.value ?? transform.rotation;
      runOnJS(onCommit)(final);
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
