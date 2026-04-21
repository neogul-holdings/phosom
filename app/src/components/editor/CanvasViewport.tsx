// Viewport wrapper that adds two-finger pinch-zoom and two-finger pan on
// top of the canvas. Two-finger gating avoids conflict with single-finger
// element pan/pinch handled by EditableElement — the element gestures
// keep working, and the viewport only claims multi-touch interactions.
//
// Zoom is anchored to the pinch focal point so the pixel under the user's
// fingers stays put. Scale is clamped to [MIN_SCALE, MAX_SCALE]; there is
// no translation clamp — the canvas can be panned off-screen freely,
// matching the behaviour of most drawing apps.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

const MIN_SCALE = 0.5;
const MAX_SCALE = 5;

type Props = {
  children: React.ReactNode;
};

export function CanvasViewport({ children }: Props) {
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);

  const startScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = scale.value;
      startTx.value = tx.value;
      startTy.value = ty.value;
    })
    .onUpdate((e) => {
      const next = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, startScale.value * e.scale),
      );
      const ratio = next / startScale.value;
      // Keep the focal point stationary: solve for translation so that
      // (focal - t) / s remains constant across the zoom step.
      tx.value = e.focalX - (e.focalX - startTx.value) * ratio;
      ty.value = e.focalY - (e.focalY - startTy.value) * ratio;
      scale.value = next;
    });

  // minPointers(2) so single-finger drags fall through to element gestures
  // and the tap-to-deselect Pressable. maxPointers(2) keeps three-finger
  // gestures out of our way.
  const pan = Gesture.Pan()
    .minPointers(2)
    .maxPointers(2)
    .onStart(() => {
      startTx.value = tx.value;
      startTy.value = ty.value;
    })
    .onUpdate((e) => {
      tx.value = startTx.value + e.translationX;
      ty.value = startTy.value + e.translationY;
    });

  const composed = Gesture.Simultaneous(pinch, pan);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composed}>
      <View style={styles.container} collapsable={false}>
        <Animated.View style={[styles.inner, animatedStyle]}>
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // transformOrigin top-left so scale applies around (0,0) of the inner
  // view. With the default center origin the focal-point math drifts —
  // zoom would pull toward the view center instead of the pinch midpoint.
  // Kept as a static style so reanimated doesn't strip it from the
  // animated style object.
  inner: { flex: 1, transformOrigin: 'top left' },
});
