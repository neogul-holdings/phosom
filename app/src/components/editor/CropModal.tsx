// CropModal — interactive image crop.
//
// UX: the image pans and zooms freely; the crop rect stays fixed (or is
// resizable via corner handles). Confirming maps the crop rect back to
// original-image pixel coordinates and runs ImageManipulator.crop.
//
// GestureHandlerRootView is required inside Modal on both iOS and Android
// so RNGH gesture detectors work correctly in a separate native root view.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  source?: string;
  onClose: () => void;
  onConfirm: (newUri: string) => void;
};

const ASPECT_PRESETS = [
  { id: 'free', label: '자유', ratio: null as number | null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

const MIN_CROP = 48;
type Corner = 'tl' | 'tr' | 'bl' | 'br';
const CORNER_SIGN: Record<Corner, { sx: number; sy: number }> = {
  tl: { sx: -1, sy: -1 },
  tr: { sx: 1, sy: -1 },
  bl: { sx: -1, sy: 1 },
  br: { sx: 1, sy: 1 },
};

export function CropModal({ visible, source, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [stageW, setStageW] = useState(0);
  const [stageH, setStageH] = useState(0);
  // Original image pixel dimensions
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  // Fitted image display dimensions (at scale=1, no translation)
  const [fitW, setFitW] = useState(0);
  const [fitH, setFitH] = useState(0);
  const [aspect, setAspect] = useState('free');
  const [busy, setBusy] = useState(false);

  // Fitted dimensions as shared values (needed in worklets for pinch focal calc)
  const swStageW = useSharedValue(0);
  const swStageH = useSharedValue(0);

  // Image transform (image moves, crop rect is fixed)
  const imgTx = useSharedValue(0);
  const imgTy = useSharedValue(0);
  const imgScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const startScale = useSharedValue(1);

  // Crop rect (stage coords)
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  // Corner gesture snapshots
  const snapX = useSharedValue(0);
  const snapY = useSharedValue(0);
  const snapW = useSharedValue(0);
  const snapH = useSharedValue(0);

  // Reset when source or stage size changes
  useEffect(() => {
    if (!source || !stageW || !stageH) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Image: RNImage } = require('react-native');
    RNImage.getSize(
      source,
      (w: number, h: number) => {
        setOrigW(w);
        setOrigH(h);
        const ratio = w / h;
        const boxRatio = stageW / stageH;
        let fw: number, fh: number;
        if (ratio > boxRatio) { fw = stageW; fh = stageW / ratio; }
        else { fh = stageH; fw = stageH * ratio; }
        setFitW(fw);
        setFitH(fh);
        // Reset image transform
        imgTx.value = 0;
        imgTy.value = 0;
        imgScale.value = 1;
        // Default crop rect = 80% of fitted image, centered
        const cropW = fw * 0.8;
        const cropH = fh * 0.8;
        cx.value = (stageW - cropW) / 2;
        cy.value = (stageH - cropH) / 2;
        cw.value = cropW;
        ch.value = cropH;
      },
      () => {},
    );
    swStageW.value = stageW;
    swStageH.value = stageH;
  }, [source, stageW, stageH]);

  // ── Image pan ──────────────────────────────────────────────────────
  const imgPan = Gesture.Pan()
    .onStart(() => {
      startTx.value = imgTx.value;
      startTy.value = imgTy.value;
    })
    .onUpdate((e) => {
      imgTx.value = startTx.value + e.translationX;
      imgTy.value = startTy.value + e.translationY;
    });

  // ── Image pinch (scale around focal point) ─────────────────────────
  const imgPinch = Gesture.Pinch()
    .onStart(() => {
      startTx.value = imgTx.value;
      startTy.value = imgTy.value;
      startScale.value = imgScale.value;
    })
    .onUpdate((e) => {
      const newScale = Math.max(0.3, startScale.value * e.scale);
      // Translate so the pinch focal point stays fixed in stage coords
      const fLocalX = (e.focalX - swStageW.value / 2 - startTx.value) / startScale.value;
      const fLocalY = (e.focalY - swStageH.value / 2 - startTy.value) / startScale.value;
      imgScale.value = newScale;
      imgTx.value = e.focalX - swStageW.value / 2 - fLocalX * newScale;
      imgTy.value = e.focalY - swStageH.value / 2 - fLocalY * newScale;
    });

  const imgGesture = Gesture.Simultaneous(imgPan, imgPinch);

  // ── Corner resize ──────────────────────────────────────────────────
  const makeCornerGesture = (corner: Corner) => {
    const { sx, sy } = CORNER_SIGN[corner];
    return Gesture.Pan()
      .minDistance(2)
      .onStart(() => {
        snapX.value = cx.value;
        snapY.value = cy.value;
        snapW.value = cw.value;
        snapH.value = ch.value;
      })
      .onUpdate((e) => {
        const oppX = snapX.value + (sx > 0 ? 0 : snapW.value);
        const oppY = snapY.value + (sy > 0 ? 0 : snapH.value);
        let dragX = snapX.value + (sx > 0 ? snapW.value : 0) + e.translationX;
        let dragY = snapY.value + (sy > 0 ? snapH.value : 0) + e.translationY;
        // Clamp to stage
        dragX = Math.max(0, Math.min(dragX, swStageW.value));
        dragY = Math.max(0, Math.min(dragY, swStageH.value));
        const nw = Math.max(MIN_CROP, Math.abs(dragX - oppX));
        const nh = Math.max(MIN_CROP, Math.abs(dragY - oppY));
        cx.value = Math.min(oppX, dragX);
        cy.value = Math.min(oppY, dragY);
        cw.value = nw;
        ch.value = nh;
      });
  };

  const cornerGestures = {
    tl: makeCornerGesture('tl'),
    tr: makeCornerGesture('tr'),
    bl: makeCornerGesture('bl'),
    br: makeCornerGesture('br'),
  };

  // ── Animated styles ────────────────────────────────────────────────
  const imageAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: imgTx.value },
      { translateY: imgTy.value },
      { scale: imgScale.value },
    ],
  }));

  const cropStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: cx.value,
    top: cy.value,
    width: cw.value,
    height: ch.value,
  }));

  const topShade = useAnimatedStyle(() => ({
    position: 'absolute' as const, left: 0, right: 0, top: 0,
    height: cy.value, backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const bottomShade = useAnimatedStyle(() => ({
    position: 'absolute' as const, left: 0, right: 0,
    top: cy.value + ch.value, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const leftShade = useAnimatedStyle(() => ({
    position: 'absolute' as const, left: 0,
    top: cy.value, width: cx.value, height: ch.value, backgroundColor: 'rgba(0,0,0,0.55)',
  }));
  const rightShade = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: cx.value + cw.value, right: 0,
    top: cy.value, height: ch.value, backgroundColor: 'rgba(0,0,0,0.55)',
  }));

  const tlStyle = useAnimatedStyle(() => ({ position: 'absolute' as const, left: cx.value - 8, top: cy.value - 8 }));
  const trStyle = useAnimatedStyle(() => ({ position: 'absolute' as const, left: cx.value + cw.value - 8, top: cy.value - 8 }));
  const blStyle = useAnimatedStyle(() => ({ position: 'absolute' as const, left: cx.value - 8, top: cy.value + ch.value - 8 }));
  const brStyle = useAnimatedStyle(() => ({ position: 'absolute' as const, left: cx.value + cw.value - 8, top: cy.value + ch.value - 8 }));
  const cornerStyles: Record<Corner, ReturnType<typeof useAnimatedStyle>> = { tl: tlStyle, tr: trStyle, bl: blStyle, br: brStyle };

  // ── Aspect preset ──────────────────────────────────────────────────
  const applyAspect = (id: string) => {
    setAspect(id);
    const preset = ASPECT_PRESETS.find((a) => a.id === id);
    if (!preset?.ratio) return;
    const centerX = cx.value + cw.value / 2;
    const centerY = cy.value + ch.value / 2;
    let nw = cw.value;
    let nh = nw / preset.ratio;
    if (nh > stageH) { nh = stageH; nw = nh * preset.ratio; }
    cx.value = Math.max(0, centerX - nw / 2);
    cy.value = Math.max(0, centerY - nh / 2);
    cw.value = nw;
    ch.value = nh;
  };

  // ── Confirm ────────────────────────────────────────────────────────
  const confirm = async () => {
    if (!source || !origW || !fitW || busy) return;
    setBusy(true);
    try {
      // Image center in stage coords = (stageW/2 + tx, stageH/2 + ty)
      // Displayed image size = (fitW * scale, fitH * scale)
      const tx = imgTx.value;
      const ty = imgTy.value;
      const scale = imgScale.value;

      // Map crop rect top-left to original image pixels
      const originNormX = (cx.value - stageW / 2 - tx) / (fitW * scale) + 0.5;
      const originNormY = (cy.value - stageH / 2 - ty) / (fitH * scale) + 0.5;
      const widthNorm = cw.value / (fitW * scale);
      const heightNorm = ch.value / (fitH * scale);

      const originX = Math.max(0, Math.round(originNormX * origW));
      const originY = Math.max(0, Math.round(originNormY * origH));
      const cropW = Math.max(1, Math.min(Math.round(widthNorm * origW), origW - originX));
      const cropH = Math.max(1, Math.min(Math.round(heightNorm * origH), origH - originY));

      const out = await ImageManipulator.manipulate(source)
        .crop({ originX, originY, width: cropW, height: cropH })
        .renderAsync()
        .then((r) => r.saveAsync({ format: SaveFormat.PNG }));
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
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: '#1a1612', paddingTop: insets.top + 8 }}>
          {/* Top bar */}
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

          {/* Stage */}
          <View
            style={styles.stage}
            onLayout={(e) => {
              setStageW(e.nativeEvent.layout.width);
              setStageH(e.nativeEvent.layout.height);
            }}>
            {/* Image layer — pan + pinch */}
            {source && fitW > 0 && (
              <GestureDetector gesture={imgGesture}>
                <Animated.View
                  style={[
                    {
                      position: 'absolute',
                      left: (stageW - fitW) / 2,
                      top: (stageH - fitH) / 2,
                      width: fitW,
                      height: fitH,
                    },
                    imageAnimStyle,
                  ]}>
                  <ExpoImage
                    source={{ uri: source }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="fill"
                  />
                </Animated.View>
              </GestureDetector>
            )}

            {/* Shade overlays + crop rect */}
            {fitW > 0 && (
              <>
                <Animated.View style={topShade} pointerEvents="none" />
                <Animated.View style={bottomShade} pointerEvents="none" />
                <Animated.View style={leftShade} pointerEvents="none" />
                <Animated.View style={rightShade} pointerEvents="none" />

                <Animated.View style={[cropStyle, styles.cropRect]} pointerEvents="none">
                  <View style={[styles.gridLine, { left: '33.333%' }]} />
                  <View style={[styles.gridLine, { left: '66.666%' }]} />
                  <View style={[styles.gridLineH, { top: '33.333%' }]} />
                  <View style={[styles.gridLineH, { top: '66.666%' }]} />
                </Animated.View>

                {/* Corner handles */}
                {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((c) => (
                  <GestureDetector key={c} gesture={cornerGestures[c]}>
                    <Animated.View hitSlop={16} style={[cornerStyles[c] as any, styles.corner]} />
                  </GestureDetector>
                ))}
              </>
            )}
          </View>

          {/* Bottom bar */}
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
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? ThemeA.ink : '#fff' }}>
                      {a.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text style={styles.hint}>이미지를 드래그·핀치해서 맞추고, 꼭짓점으로 영역을 조절하세요</Text>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: Spacing.four, paddingVertical: 12,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontWeight: '700', fontSize: 15 },
  confirmBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: ThemeA.accent },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  stage: { flex: 1, margin: Spacing.four, borderRadius: Radii.md, overflow: 'hidden', backgroundColor: '#000' },
  cropRect: { borderWidth: 2, borderColor: '#fff' },
  gridLine: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.4)' },
  gridLineH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.4)' },
  corner: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', borderWidth: 2, borderColor: ThemeA.accent },
  bottomBar: { paddingVertical: 12, paddingBottom: 24, gap: 10, backgroundColor: 'rgba(0,0,0,0.6)' },
  aspectChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  hint: { color: 'rgba(255,255,255,0.6)', fontSize: 11, textAlign: 'center' },
});
