// CropModal — interactive image crop.
//
// UX: the image pans and zooms freely; the crop rect stays fixed (or is
// resizable via corner handles). Confirming maps the crop rect back to
// original-image pixel coordinates and runs ImageManipulator.crop.
//
// GestureHandlerRootView is required inside Modal on both iOS and Android
// so RNGH gesture detectors work correctly in a separate native root view.

import { Image as ExpoImage } from 'expo-image';
import { FlipType, manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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

import { AspectBar } from './crop/AspectBar';
import {
  ASPECT_PRESETS,
  CORNER_SIGN,
  Corner,
  MIN_CROP,
  cropRectToImagePixels,
  fitToBox,
} from './crop/cropMath';

type Props = {
  visible: boolean;
  source?: string;
  onClose: () => void;
  onConfirm: (newUri: string) => void;
};

export function CropModal({ visible, source, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [stageW, setStageW] = useState(0);
  const [stageH, setStageH] = useState(0);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  const [fitW, setFitW] = useState(0);
  const [fitH, setFitH] = useState(0);
  const [aspect, setAspect] = useState('free');
  const [busy, setBusy] = useState(false);
  // EXIF-rotated images render correctly via expo-image but
  // ImageManipulator operates on the raw bytes — a center crop in the
  // UI ends up offset on disk. Normalize the source once with a no-op
  // pass so subsequent crops use the same pixel basis the UI shows.
  const [normalizedSource, setNormalizedSource] = useState<string | undefined>(undefined);
  const lastNormalizedFor = useRef<string | undefined>(undefined);

  const swStageW = useSharedValue(0);
  const swStageH = useSharedValue(0);

  const imgTx = useSharedValue(0);
  const imgTy = useSharedValue(0);
  const imgScale = useSharedValue(1);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const startScale = useSharedValue(1);

  const cx = useSharedValue(0);
  const cy = useSharedValue(0);
  const cw = useSharedValue(0);
  const ch = useSharedValue(0);
  const snapX = useSharedValue(0);
  const snapY = useSharedValue(0);
  const snapW = useSharedValue(0);
  const snapH = useSharedValue(0);

  // Bake EXIF orientation into a fresh PNG so display and crop use the
  // same pixel basis. Only re-runs when the input source changes.
  useEffect(() => {
    if (!source) {
      setNormalizedSource(undefined);
      lastNormalizedFor.current = undefined;
      return;
    }
    if (lastNormalizedFor.current === source) return;
    let cancelled = false;
    lastNormalizedFor.current = source;
    // Empty-actions manipulateAsync may skip pixel processing on some
    // SDK versions, leaving the EXIF rotation only in metadata. A pair
    // of horizontal flips is a visual no-op but guarantees a fresh
    // bitmap pass that bakes the orientation into the output PNG.
    manipulateAsync(
      source,
      [{ flip: FlipType.Horizontal }, { flip: FlipType.Horizontal }],
      { format: SaveFormat.PNG },
    )
      .then((res) => {
        if (!cancelled) setNormalizedSource(res.uri);
      })
      .catch((err) => {
        console.warn('CropModal: source normalization failed', err);
        if (!cancelled) setNormalizedSource(source);
      });
    return () => {
      cancelled = true;
    };
  }, [source]);

  useEffect(() => {
    if (!normalizedSource || !stageW || !stageH) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Image: RNImage } = require('react-native');
    RNImage.getSize(
      normalizedSource,
      (w: number, h: number) => {
        setOrigW(w);
        setOrigH(h);
        const fit = fitToBox(w, h, stageW, stageH);
        setFitW(fit.w);
        setFitH(fit.h);
        imgTx.value = 0;
        imgTy.value = 0;
        imgScale.value = 1;
        const cropW = fit.w * 0.8;
        const cropH = fit.h * 0.8;
        cx.value = (stageW - cropW) / 2;
        cy.value = (stageH - cropH) / 2;
        cw.value = cropW;
        ch.value = cropH;
      },
      () => {},
    );
    swStageW.value = stageW;
    swStageH.value = stageH;
  }, [normalizedSource, stageW, stageH]);

  const imgPan = Gesture.Pan()
    .onStart(() => {
      startTx.value = imgTx.value;
      startTy.value = imgTy.value;
    })
    .onUpdate((e) => {
      imgTx.value = startTx.value + e.translationX;
      imgTy.value = startTy.value + e.translationY;
    });

  const imgPinch = Gesture.Pinch()
    .onStart(() => {
      startTx.value = imgTx.value;
      startTy.value = imgTy.value;
      startScale.value = imgScale.value;
    })
    .onUpdate((e) => {
      const newScale = Math.max(0.3, startScale.value * e.scale);
      const fLocalX = (e.focalX - swStageW.value / 2 - startTx.value) / startScale.value;
      const fLocalY = (e.focalY - swStageH.value / 2 - startTy.value) / startScale.value;
      imgScale.value = newScale;
      imgTx.value = e.focalX - swStageW.value / 2 - fLocalX * newScale;
      imgTy.value = e.focalY - swStageH.value / 2 - fLocalY * newScale;
    });

  const imgGesture = Gesture.Simultaneous(imgPan, imgPinch);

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

  const confirm = async () => {
    if (!normalizedSource || !origW || !fitW || busy) return;
    setBusy(true);
    try {
      const { originX, originY, width, height } = cropRectToImagePixels({
        cropX: cx.value, cropY: cy.value, cropW: cw.value, cropH: ch.value,
        stageW, stageH, fitW, fitH, origW, origH,
        imgTx: imgTx.value, imgTy: imgTy.value, imgScale: imgScale.value,
      });
      // The new ImageManipulator.manipulate(...).crop(rect) chain ignores
      // originX/originY on Android in this SDK build. Legacy
      // manipulateAsync honours the full rect when fed a normalized
      // source (EXIF orientation already baked in).
      const out = await manipulateAsync(
        normalizedSource,
        [{ crop: { originX, originY, width, height } }],
        { format: SaveFormat.PNG },
      );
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
              setStageW(e.nativeEvent.layout.width);
              setStageH(e.nativeEvent.layout.height);
            }}>
            {normalizedSource && fitW > 0 && (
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
                    source={{ uri: normalizedSource }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="fill"
                  />
                </Animated.View>
              </GestureDetector>
            )}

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

                {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((c) => (
                  <GestureDetector key={c} gesture={cornerGestures[c]}>
                    <Animated.View hitSlop={16} style={[cornerStyles[c] as any, styles.corner]} />
                  </GestureDetector>
                ))}
              </>
            )}
          </View>

          <AspectBar aspect={aspect} onPick={applyAspect} />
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
});
