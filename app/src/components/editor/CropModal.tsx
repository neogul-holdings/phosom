// CropModal — interactive image crop using expo-image-manipulator.
//
// Flow:
//  1. Load source image, read pixel dimensions via Image.getSize.
//  2. Fit image into the stage; the crop rect lives in stage pixel space
//     and is clamped to the fitted image's bounds.
//  3. Pan the rect body, or pinch anywhere on the rect, or drag one of
//     the four corners to resize from that corner (opposite corner stays).
//  4. Confirm maps container coords → image pixel coords and runs
//     ImageManipulator.manipulate().crop({...}).
//
// All gesture state lives in shared values so onStart/onUpdate worklets
// can read it directly on the UI thread — React refs don't cross thread
// boundaries in Reanimated 4.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useState } from 'react';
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
import Animated, {
  SharedValue,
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

type FittedImage = {
  px: { w: number; h: number };
  rect: { x: number; y: number; w: number; h: number };
};

const ASPECT_PRESETS = [
  { id: 'free', label: '자유', ratio: null as number | null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

const MIN_CROP = 40;
type Corner = 'tl' | 'tr' | 'bl' | 'br';
const CORNER_SIGN: Record<Corner, { sx: number; sy: number }> = {
  tl: { sx: -1, sy: -1 },
  tr: { sx: 1, sy: -1 },
  bl: { sx: -1, sy: 1 },
  br: { sx: 1, sy: 1 },
};

export function CropModal({ visible, source, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [containerW, setContainerW] = useState(0);
  const [containerH, setContainerH] = useState(0);
  const [fitted, setFitted] = useState<FittedImage | null>(null);
  const [aspect, setAspect] = useState<string>('free');
  const [busy, setBusy] = useState(false);

  // Current crop rect (stage pixels).
  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);

  // Fitted-image rect as shared values so worklets can clamp without
  // referencing the fitted React state.
  const fx = useSharedValue(0);
  const fy = useSharedValue(0);
  const fw = useSharedValue(0);
  const fh = useSharedValue(0);

  // Gesture-start snapshots (shared so worklets can read them).
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startW = useSharedValue(0);
  const startH = useSharedValue(0);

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
        fx.value = rx;
        fy.value = ry;
        fw.value = rw;
        fh.value = rh;
        const startCropW = rw * 0.8;
        const startCropH = rh * 0.8;
        cx.value = rx + (rw - startCropW) / 2;
        cy.value = ry + (rh - startCropH) / 2;
        cw.value = startCropW;
        ch.value = startCropH;
      },
      () => {},
    );
  }, [source, containerW, containerH]);

  // ── Pan body = translate ───────────────────────────────────────────
  const bodyPan = Gesture.Pan()
    .minDistance(2)
    .onStart(() => {
      startX.value = cx.value;
      startY.value = cy.value;
    })
    .onUpdate((e) => {
      const minX = fx.value;
      const maxX = fx.value + fw.value - cw.value;
      const minY = fy.value;
      const maxY = fy.value + fh.value - ch.value;
      cx.value = Math.max(minX, Math.min(startX.value + e.translationX, maxX));
      cy.value = Math.max(minY, Math.min(startY.value + e.translationY, maxY));
    });

  // ── Pinch on body = scale around center ────────────────────────────
  const bodyPinch = Gesture.Pinch()
    .onStart(() => {
      startX.value = cx.value;
      startY.value = cy.value;
      startW.value = cw.value;
      startH.value = ch.value;
    })
    .onUpdate((e) => {
      const centerX = startX.value + startW.value / 2;
      const centerY = startY.value + startH.value / 2;
      let nw = startW.value * e.scale;
      let nh = startH.value * e.scale;
      // Bound by image rect
      nw = Math.max(MIN_CROP, Math.min(nw, fw.value));
      nh = Math.max(MIN_CROP, Math.min(nh, fh.value));
      let nx = centerX - nw / 2;
      let ny = centerY - nh / 2;
      // Clamp into image rect
      nx = Math.max(fx.value, Math.min(nx, fx.value + fw.value - nw));
      ny = Math.max(fy.value, Math.min(ny, fy.value + fh.value - nh));
      cx.value = nx;
      cy.value = ny;
      cw.value = nw;
      ch.value = nh;
    });

  const bodyGesture = Gesture.Simultaneous(bodyPan, bodyPinch);

  // ── Corner resize ──────────────────────────────────────────────────
  const makeCornerGesture = (corner: Corner) => {
    const { sx, sy } = CORNER_SIGN[corner];
    return Gesture.Pan()
      .minDistance(2)
      .onStart(() => {
        startX.value = cx.value;
        startY.value = cy.value;
        startW.value = cw.value;
        startH.value = ch.value;
      })
      .onUpdate((e) => {
        // Fixed opposite corner (in stage coords)
        const oppX = startX.value + (sx > 0 ? 0 : startW.value);
        const oppY = startY.value + (sy > 0 ? 0 : startH.value);
        // New dragged-corner position (after clamping to image rect)
        let dragX = startX.value + (sx > 0 ? startW.value : 0) + e.translationX;
        let dragY = startY.value + (sy > 0 ? startH.value : 0) + e.translationY;
        dragX = Math.max(fx.value, Math.min(dragX, fx.value + fw.value));
        dragY = Math.max(fy.value, Math.min(dragY, fy.value + fh.value));
        let nw = Math.abs(dragX - oppX);
        let nh = Math.abs(dragY - oppY);
        if (nw < MIN_CROP) nw = MIN_CROP;
        if (nh < MIN_CROP) nh = MIN_CROP;
        const nx = Math.min(oppX, dragX);
        const ny = Math.min(oppY, dragY);
        cx.value = nx;
        cy.value = ny;
        cw.value = nw;
        ch.value = nh;
      });
  };
  const cornerGestures: Record<Corner, ReturnType<typeof makeCornerGesture>> = {
    tl: makeCornerGesture('tl'),
    tr: makeCornerGesture('tr'),
    bl: makeCornerGesture('bl'),
    br: makeCornerGesture('br'),
  };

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
    const nx = Math.max(
      fitted.rect.x,
      Math.min(centerX - nw / 2, fitted.rect.x + fitted.rect.w - nw),
    );
    const ny = Math.max(
      fitted.rect.y,
      Math.min(centerY - nh / 2, fitted.rect.y + fitted.rect.h - nh),
    );
    cx.value = nx;
    cy.value = ny;
    cw.value = nw;
    ch.value = nh;
  };

  // ── Styles driven by shared values ─────────────────────────────────
  const overlayStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    left: cx.value,
    top: cy.value,
    width: cw.value,
    height: ch.value,
  }));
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

  // Corner dot positions derived from the live crop rect.
  const cornerAnim = (which: Corner) =>
    useAnimatedStyle(() => {
      const left =
        which === 'tl' || which === 'bl' ? cx.value - 8 : cx.value + cw.value - 8;
      const top =
        which === 'tl' || which === 'tr' ? cy.value - 8 : cy.value + ch.value - 8;
      return { position: 'absolute' as const, left, top };
    });
  const tlAnim = cornerAnim('tl');
  const trAnim = cornerAnim('tr');
  const blAnim = cornerAnim('bl');
  const brAnim = cornerAnim('br');
  const cornerAnims: Record<Corner, ReturnType<typeof cornerAnim>> = {
    tl: tlAnim,
    tr: trAnim,
    bl: blAnim,
    br: brAnim,
  };

  const confirm = async () => {
    if (!source || !fitted || busy) return;
    setBusy(true);
    try {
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
            <>
              <Animated.View style={topShade} pointerEvents="none" />
              <Animated.View style={bottomShade} pointerEvents="none" />
              <Animated.View style={leftShade} pointerEvents="none" />
              <Animated.View style={rightShade} pointerEvents="none" />

              {/* Body — pan + pinch. Sits under the corners in z-order
                  so corners win at their touch areas. */}
              <GestureDetector gesture={bodyGesture}>
                <Animated.View style={[overlayStyle, styles.cropRect]}>
                  <View style={[styles.gridLine, { left: '33.333%' }]} />
                  <View style={[styles.gridLine, { left: '66.666%' }]} />
                  <View style={[styles.gridLineH, { top: '33.333%' }]} />
                  <View style={[styles.gridLineH, { top: '66.666%' }]} />
                </Animated.View>
              </GestureDetector>

              {/* Four corner dots — each its own resize gesture. */}
              {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((c) => (
                <GestureDetector key={c} gesture={cornerGestures[c]}>
                  <Animated.View
                    hitSlop={16}
                    style={[cornerAnims[c], styles.corner]}
                  />
                </GestureDetector>
              ))}
            </>
          )}
        </View>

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
          <Text style={styles.hint}>
            영역을 드래그·핀치하거나 꼭짓점을 끌어 맞춰주세요
          </Text>
        </View>
      </View>
    </Modal>
  );
}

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
    width: 16,
    height: 16,
    borderRadius: 8,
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
