// Free-form rotation handle rendered at canvas level so it is never
// clipped by the element's bounds.
//
// Commits rotation on every gesture update (same pattern as ResizeCorner),
// so the element tracks the drag in sync with React re-renders.
//
// While dragging, the angle magnetically locks to a configured set of
// snap targets (multiples of 30° + 45° diagonals) within ±radius. A
// short haptic pulse fires the moment the rotation enters a new snap
// zone — leaving a zone is silent so the device does not buzz on every
// flick. The snap math runs on the worklet thread so per-frame onUpdate
// stays JS-thread-free; haptic + onChange dispatch via runOnJS only.

import React from 'react';
import { Vibration, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue } from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';
import { ROTATION_SNAP_ANGLES, ROTATION_SNAP_RADIUS_DEG } from './editorConstants';

const HANDLE_SIZE = 28;
const ARM = 30;
const HAPTIC_PULSE_MS = 15;
// Sentinel for "no snap currently engaged"; stored in a shared value so
// transition detection (engage / move-to-different-snap) is cheap on
// the worklet thread.
const NO_SNAP = -1;

/**
 * Pure helper. Given a raw rotation in degrees (which may be negative
 * or larger than 360 since gestures accumulate), returns the snapped
 * angle plus the snap target index that engaged (or NO_SNAP / -1).
 *
 * The match runs modulo 360 with shortest-arc distance, then re-applies
 * the wrap count so a pre-rotation of e.g. 720° still snaps to the
 * nearest 30° tick at 720+30 instead of unwinding to a low angle.
 */
function applyRotationSnap(angle: number): { snapped: number; snapIndex: number } {
  'worklet';
  const normalized = ((angle % 360) + 360) % 360;
  let bestIndex = -1;
  let bestDiff = ROTATION_SNAP_RADIUS_DEG + 1;
  let bestOffset = 0;
  for (let i = 0; i < ROTATION_SNAP_ANGLES.length; i++) {
    const target = ROTATION_SNAP_ANGLES[i];
    // Shortest signed arc from normalized to target, in (-180, 180].
    const offset = (((target - normalized + 540) % 360) - 180);
    const diff = offset < 0 ? -offset : offset;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIndex = i;
      bestOffset = offset;
    }
  }
  if (bestIndex === -1 || bestDiff > ROTATION_SNAP_RADIUS_DEG) {
    return { snapped: angle, snapIndex: NO_SNAP };
  }
  return { snapped: angle + bestOffset, snapIndex: bestIndex };
}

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
  const tickHaptic = () => Vibration.vibrate(HAPTIC_PULSE_MS);
  const armLength = transform.height / 2 + ARM;
  const startAngle = useSharedValue(0);
  const startRot = useSharedValue(0);
  // Tracks which snap target is currently engaged so we only haptic on
  // entry, not every frame the rotation hovers within the snap radius.
  const lastSnapIndex = useSharedValue(NO_SNAP);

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
      lastSnapIndex.value = NO_SNAP;
      runOnJS(begin)();
    })
    .onUpdate((e) => {
      const absCx = canvasAbs.x + cx;
      const absCy = canvasAbs.y + cy;
      const a = Math.atan2(e.absoluteY - absCy, e.absoluteX - absCx);
      const deltaDeg = ((a - startAngle.value) * 180) / Math.PI;
      const raw = startRot.value + deltaDeg;
      const { snapped, snapIndex } = applyRotationSnap(raw);
      // Fire a haptic only on transition into a NEW snap target so the
      // user feels the lock without being buzzed on every frame inside
      // the radius. Leaving the radius is silent.
      if (snapIndex !== NO_SNAP && snapIndex !== lastSnapIndex.value) {
        runOnJS(tickHaptic)();
      }
      lastSnapIndex.value = snapIndex;
      runOnJS(onChange)(snapped);
    })
    .onFinalize(() => {
      lastSnapIndex.value = NO_SNAP;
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
