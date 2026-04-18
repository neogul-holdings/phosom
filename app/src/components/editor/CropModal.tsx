// CropModal — interactive image crop using expo-image-manipulator.
//
// Flow:
//  1. Load source image, read pixel dimensions via Image.getSize.
//  2. Fit image into a square box; the crop rectangle lives in the box's
//     coordinate space and is clamped to the image's visible bounds.
//  3. Pan moves the rect; pinch resizes around its center.
//  4. Confirm maps container coords → image pixel coords and runs
//     ImageManipulator.manipulateAsync({ crop: {...} }).

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image as RNImage,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  source?: string;
  onClose: () => void;
  onConfirm: (newUri: string) => void;
};

type FittedImage = {
  /** Image native pixel size. */
  px: { w: number; h: number };
  /** Where the image lies inside the container after aspect-fit. */
  rect: { x: number; y: number; w: number; h: number };
};

const ASPECT_PRESETS = [
  { id: 'free', label: '자유', ratio: null as number | null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

export function CropModal({ visible, source, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [containerW, setContainerW] = useState(0);
  const [containerH, setContainerH] = useState(0);
  const [fitted, setFitted] = useState<FittedImage | null>(null);
  const [aspect, setAspect] = useState<string>('free');
  const [busy, setBusy] = useState(false);

  // Crop rect in container pixel space, backed by shared values for gestures.
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  const savedX = useRef(0);
  const savedY = useRef(0);
  const savedW = useRef(0);
  const savedH = useRef(0);

  // Load image size and compute fitted placement when source / container change.
  useEffect(() => {
    if (!source || !containerW || !containerH) return;
    RNImage.getSize(
      source,
      (w, h) => {
        const ratio = w / h;
        const boxRatio = containerW / containerH;
        let rw: number;
        let rh: number;
        if (ratio > boxRatio) {
          rw = containerW;
          rh = containerW / ratio;
        } else {
          rh = containerH;
          rw = containerH * ratio;
        }
        const rx = (containerW - rw) / 2;
        const ry = (containerH - rh) / 2;
        setFitted({ px: { w, h }, rect: { x: rx, y: ry, w: rw, h: rh } });
        // start crop at 80% centered
        const startW = rw * 0.8;
        const startH = rh * 0.8;
        cx.value = rx + (rw - startW) / 2;
        cy.value = ry + (rh - startH) / 2;
        cw.value = startW;
        ch.value = startH;
      },
      () => {},
    );
  }, [source, containerW, containerH]);

  const clamp = (x: number, y: number, w: number, h: number) => {
    'worklet';
    if (!fitted) return { x, y, w, h };
    const r = fitted.rect;
    const minSize = 40;
    const nw = Math.max(minSize, Math.min(w, r.w));
    const nh = Math.max(minSize, Math.min(h, r.h));
    const nx = Math.max(r.x, Math.min(x, r.x + r.w - nw));
    const ny = Math.max(r.y, Math.min(y, r.y + r.h - nh));
    return { x: nx, y: ny, w: nw, h: nh };
  };

  const snapshot = () => {
    savedX.current = cx.value;
    savedY.current = cy.value;
    savedW.current = cw.value;
    savedH.current = ch.value;
  };

  const pan = Gesture.Pan()
    .onStart(() => runOnJS(snapshot)())
    .onUpdate((e) => {
      const c = clamp(
        savedX.current + e.translationX,
        savedY.current + e.translationY,
        cw.value,
        ch.value,
      );
      cx.value = c.x;
      cy.value = c.y;
    });

  const pinch = Gesture.Pinch()
    .onStart(() => runOnJS(snapshot)())
    .onUpdate((e) => {
      const centerX = savedX.current + savedW.current / 2;
      const centerY = savedY.current + savedH.current / 2;
      let nw = savedW.current * e.scale;
      let nh = savedH.current * e.scale;
      // Respect current aspect preset if set
      const preset = ASPECT_PRESETS.find((a) => a.id === aspect);
      if (preset?.ratio) nh = nw / preset.ratio;
      const c = clamp(centerX - nw / 2, centerY - nh / 2, nw, nh);
      cx.value = c.x;
      cy.value = c.y;
      cw.value = c.w;
      ch.value = c.h;
    });

  const composed = Gesture.Simultaneous(pan, pinch);

  const applyAspect = (id: string) => {
    setAspect(id);
    const preset = ASPECT_PRESETS.find((a) => a.id === id);
    if (!preset?.ratio || !fitted) return;
    const centerX = cx.value + cw.value / 2;
    const centerY = cy.value + ch.value / 2;
    let nw = cw.value;
    let nh = nw / preset.ratio;
    if (nh > fitted.rect.h) {
      nh = fitted.rect.h;
      nw = nh * preset.ratio;
    }
    const c = clamp(centerX - nw / 2, centerY - nh / 2, nw, nh);
    cx.value = c.x;
    cy.value = c.y;
    cw.value = c.w;
    ch.value = c.h;
  };

  const overlayStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: cx.value,
    top: cy.value,
    width: cw.value,
    height: ch.value,
  }));

  // Dim overlays outside the crop rect (top, bottom, left, right shades).
  const topShade = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: 0,
    height: cy.value,
    backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const bottomShade = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: 0,
    right: 0,
    top: cy.value + ch.value,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const leftShade = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: 0,
    top: cy.value,
    width: cx.value,
    height: ch.value,
    backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const rightShade = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: cx.value + cw.value,
    right: 0,
    top: cy.value,
    height: ch.value,
    backgroundColor: 'rgba(0,0,0,0.55)',
  }));

  const confirm = async () => {
    if (!source || !fitted || busy) return;
    setBusy(true);
    try {
      // Map container coords → image pixel coords.
      const scale = fitted.px.w / fitted.rect.w;
      const originX = Math.max(0, Math.round((cx.value - fitted.rect.x) * scale));
      const originY = Math.max(0, Math.round((cy.value - fitted.rect.y) * scale));
      const width = Math.max(1, Math.round(cw.value * scale));
      const height = Math.max(1, Math.round(ch.value * scale));
      const ctx = ImageManipulator.manipulate(source);
      ctx.crop({ originX, originY, width, height });
      const ref = await ctx.renderAsync();
      const out = await ref.saveAsync({ format: SaveFormat.PNG });
      onConfirm(out.uri);
      onClose();
    } catch (e) {
      console.warn('crop failed', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#1a1612', paddingTop: insets.top + 8 }}>
        {/* top bar */}
        <View style={styles.topBar}>
          <Pressable style={styles.iconBtn} onPress={onClose}>
            <Icon name="close" size={18} color="#fff" />
          </Pressable>
          <Text style={styles.title}>자르기</Text>
          <Pressable
            style={[styles.confirmBtn, { opacity: busy ? 0.5 : 1 }]}
            onPress={confirm}
            disabled={busy}>
            <Text style={styles.confirmText}>{busy ? '처리 중…' : '완료'}</Text>
          </Pressable>
        </View>

        {/* stage */}
        <View
          style={styles.stage}
          onLayout={(e) => {
            setContainerW(e.nativeEvent.layout.width);
            setContainerH(e.nativeEvent.layout.height);
          }}>
          {source && (
            <ExpoImage
              source={{ uri: source }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          )}
          {fitted && (
            <GestureDetector gesture={composed}>
              <Animated.View style={StyleSheet.absoluteFill}>
                <Animated.View style={topShade} pointerEvents="none" />
                <Animated.View style={bottomShade} pointerEvents="none" />
                <Animated.View style={leftShade} pointerEvents="none" />
                <Animated.View style={rightShade} pointerEvents="none" />
                <Animated.View style={[overlayStyle, styles.cropRect]} pointerEvents="none">
                  {/* grid */}
                  <View style={[styles.gridLine, { left: '33.333%' }]} />
                  <View style={[styles.gridLine, { left: '66.666%' }]} />
                  <View style={[styles.gridLineH, { top: '33.333%' }]} />
                  <View style={[styles.gridLineH, { top: '66.666%' }]} />
                  {/* corners */}
                  {(['tl', 'tr', 'bl', 'br'] as const).map((p) => (
                    <View key={p} style={[styles.corner, cornerPos[p]]} />
                  ))}
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          )}
        </View>

        {/* aspect presets */}
        <View style={styles.bottomBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: Spacing.four }}>
            {ASPECT_PRESETS.map((a) => {
              const active = aspect === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => applyAspect(a.id)}
                  style={[
                    styles.aspectChip,
                    {
                      backgroundColor: active ? '#fff' : 'rgba(255,255,255,0.14)',
                      borderColor: active ? '#fff' : 'rgba(255,255,255,0.2)',
                    },
                  ]}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? ThemeA.ink : '#fff',
                    }}>
                    {a.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={styles.hint}>영역을 드래그·핀치해서 자를 부분을 맞춰주세요</Text>
        </View>
      </View>
    </Modal>
  );
}

const cornerPos = {
  tl: { top: -6, left: -6 },
  tr: { top: -6, right: -6 },
  bl: { bottom: -6, left: -6 },
  br: { bottom: -6, right: -6 },
} as const;

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontWeight: '700', fontSize: 15 },
  confirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: ThemeA.accent,
  },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  stage: {
    flex: 1,
    margin: Spacing.four,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  cropRect: {
    borderWidth: 2,
    borderColor: '#fff',
  },
  gridLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  corner: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: ThemeA.accent,
  },
  bottomBar: {
    paddingVertical: 12,
    paddingBottom: 24,
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  aspectChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  hint: { color: 'rgba(255,255,255,0.6)', fontSize: 11, textAlign: 'center' },
});
