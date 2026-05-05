// Corner resize handle rendered at canvas level.
//
// Each of the four corners is an independent 16px dot with a pan gesture.
// Dragging a corner resizes the element so that corner follows the finger
// while the OPPOSITE corner stays fixed in screen space — the natural
// behaviour you'd expect from a design tool. Rotation is preserved.
//
// Math (all in canvas-display pixels):
//   - θ               element rotation (radians, CW positive in screen y-down)
//   - (cx, cy)        element center
//   - (sx, sy)        corner sign, e.g. TL = (-1, -1), BR = (+1, +1)
//   - finger delta    (Δx, Δy) in screen
//   - local delta     (Δx', Δy') = rotation-inverse by θ applied to (Δx, Δy)
//   - newW            = oldW + sx * Δx'   (clamped to minimum)
//   - newH            = oldH + sy * Δy'
//   - opposite corner screen position stays fixed, so:
//       newCenter     = oppScreen + rot(sx * newW/2, sy * newH/2)
//       newX, newY    = newCenter − (newW/2, newH/2)
//
// Unlike the rotation handle, resize commits on every update via setState
// (through onChange). That keeps the element's layout prop in sync with
// the corner position so there's no snap-back flicker, at the cost of
// O(frames) renders. React batches within a frame so this is fine for a
// single element.

import React from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue } from 'react-native-reanimated';

import { ThemeA } from '@/constants/theme';
import { EditableTransform } from './EditableElement';

export type Corner = 'tl' | 'tr' | 'bl' | 'br';

type Props = {
  /** Element transform in canvas-display coordinates. */
  transform: EditableTransform;
  corner: Corner;
  /** Emits the new transform on each update, in canvas-display coordinates. */
  onChange: (t: EditableTransform) => void;
  /**
   * Fired when the pan gesture activates. Pair with {@link onChangeEnd}
   * to batch the entire resize into one undo entry.
   */
  onChangeStart?: () => void;
  /** Fired on gesture end / cancel / fail. Idempotent. */
  onChangeEnd?: () => void;
};

const HANDLE_SIZE = 16;
const MIN_SIZE = 24;

const CORNER_SIGN: Record<Corner, { sx: number; sy: number }> = {
  tl: { sx: -1, sy: -1 },
  tr: { sx: 1, sy: -1 },
  bl: { sx: -1, sy: 1 },
  br: { sx: 1, sy: 1 },
};

export function ResizeCorner({ transform, corner, onChange, onChangeStart, onChangeEnd }: Props) {
  const begin = () => onChangeStart?.();
  const end = () => onChangeEnd?.();
  const { sx, sy } = CORNER_SIGN[corner];
  const theta = (transform.rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  // Handle visual position: rotated corner offset added to element center.
  const cx = transform.x + transform.width / 2;
  const cy = transform.y + transform.height / 2;
  const localX = (sx * transform.width) / 2;
  const localY = (sy * transform.height) / 2;
  const handleX = cx + localX * cos - localY * sin;
  const handleY = cy + localX * sin + localY * cos;

  // Snapshot captured at gesture start so math is relative to initial state.
  const startTransform = useSharedValue<EditableTransform>(transform);
  const startFinger = useSharedValue({ x: 0, y: 0 });

  const pan = Gesture.Pan()
    .minDistance(2)
    .onStart((e) => {
      startTransform.value = transform;
      startFinger.value = { x: e.absoluteX, y: e.absoluteY };
      runOnJS(begin)();
    })
    .onUpdate((e) => {
      const s = startTransform.value;
      const dx = e.absoluteX - startFinger.value.x;
      const dy = e.absoluteY - startFinger.value.y;

      // Unrotate drag delta into element-local axes.
      const dxL = dx * cos + dy * sin;
      const dyL = -dx * sin + dy * cos;

      const newW = Math.max(MIN_SIZE, s.width + sx * dxL);
      const newH = Math.max(MIN_SIZE, s.height + sy * dyL);

      // Opposite corner screen position at gesture start.
      const oppLocalX = (-sx * s.width) / 2;
      const oppLocalY = (-sy * s.height) / 2;
      const sCx = s.x + s.width / 2;
      const sCy = s.y + s.height / 2;
      const oppScrX = sCx + oppLocalX * cos - oppLocalY * sin;
      const oppScrY = sCy + oppLocalX * sin + oppLocalY * cos;

      // New center so the opposite corner stays put.
      const nLocalX = (sx * newW) / 2;
      const nLocalY = (sy * newH) / 2;
      const newCx = oppScrX + nLocalX * cos - nLocalY * sin;
      const newCy = oppScrY + nLocalX * sin + nLocalY * cos;

      runOnJS(onChange)({
        x: newCx - newW / 2,
        y: newCy - newH / 2,
        width: newW,
        height: newH,
        rotation: s.rotation,
      });
    })
    .onFinalize(() => {
      runOnJS(end)();
    });

  return (
    <GestureDetector gesture={pan}>
      <View
        hitSlop={14}
        style={{
          position: 'absolute',
          left: handleX - HANDLE_SIZE / 2,
          top: handleY - HANDLE_SIZE / 2,
          width: HANDLE_SIZE,
          height: HANDLE_SIZE,
          borderRadius: HANDLE_SIZE / 2,
          backgroundColor: '#fff',
          borderWidth: 2,
          borderColor: ThemeA.accent,
        }}
      />
    </GestureDetector>
  );
}
