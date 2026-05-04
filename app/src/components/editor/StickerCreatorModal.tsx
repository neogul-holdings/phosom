// Two-step wizard for creating a user sticker.
//
//   1. Source — open the gallery or camera through
//      react-native-image-crop-picker, which performs the crop in its
//      own native UI. We use this library instead of building on
//      expo-image-picker + a custom crop modal because the crop math
//      in our Reanimated-based modal didn't reliably match the
//      ImageManipulator output on this SDK build.
//   2. Background — keep the cropped image as-is, or strip the
//      background. The background-removal button is wired as a no-op
//      placeholder for now; real RMBG-1.4 integration lands later.

import {
  removeBackground as runRemoveBackground,
  type BgRemoverProgress,
} from 'expo-bg-remover';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { BgRemoveProgressModal } from '@/components/editor/BgRemoveProgressModal';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { alertActionFailed } from '@/lib/dialogs';

type Step = 'source' | 'bg';

type Props = {
  visible: boolean;
  onClose: () => void;
  onComplete: (finalUri: string, options: { removedBackground: boolean }) => void;
};

// uCrop downsamples to <=CROPPER_MAX on the longest side while keeping
// the user's freeform aspect. We bump the cap above the model's
// 1024x1024 inference resolution so the final composited PNG keeps
// the source's RGB detail — RMBG only needs a 1024 mask, but the
// cropped layer underneath benefits from extra pixels when stickers
// are scaled large on the canvas. 2048 stays well under the typical
// peak-memory budget for ARGB_8888 intermediates.
//
// Dimension caps go through compressImageMaxWidth/Height (which keep
// the user's chosen aspect) instead of width/height (which scale the
// freestyle crop to a fixed box, squishing tall/wide selections into
// a square — the bug that made every saved sticker look square in the
// rail/preview/canvas).
const CROPPER_MAX = 2048;

const CROPPER_OPTIONS = {
  cropping: true as const,
  freeStyleCropEnabled: true,
  mediaType: 'photo' as const,
  compressImageMaxWidth: CROPPER_MAX,
  compressImageMaxHeight: CROPPER_MAX,
  compressImageQuality: 0.9,
  includeExif: false,
  cropperToolbarTitle: '자르기',
  cropperChooseText: '완료',
  cropperCancelText: '취소',
};

// RMBG 1.4 only ships the Android pipeline today; iOS callers see the
// option labelled as "곧 지원" and the button stays disabled.
const BG_REMOVAL_AVAILABLE = Platform.OS === 'android';

export function StickerCreatorModal({ visible, onClose, onComplete }: Props) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const [step, setStep] = useState<Step>('source');
  const [croppedUri, setCroppedUri] = useState<string | null>(null);
  const [croppedAspect, setCroppedAspect] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [bgRemoving, setBgRemoving] = useState(false);
  const [bgProgress, setBgProgress] = useState<BgRemoverProgress | null>(null);

  // Reset every time the modal closes so the next open starts fresh.
  useEffect(() => {
    if (!visible) {
      setStep('source');
      setCroppedUri(null);
      setCroppedAspect(1);
      setBusy(false);
      setBgRemoving(false);
      setBgProgress(null);
    }
  }, [visible]);

  // Probe the cropped image so the BG-step preview can render at its
  // actual aspect instead of being letterboxed inside a forced square.
  // Failure (decode error, missing file) falls back to a square preview.
  useEffect(() => {
    if (!croppedUri) return;
    let cancelled = false;
    RNImage.getSize(
      croppedUri,
      (w, h) => {
        if (!cancelled && w > 0 && h > 0) setCroppedAspect(w / h);
      },
      () => {
        if (!cancelled) setCroppedAspect(1);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [croppedUri]);

  const handlePickGallery = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const image = await ImageCropPicker.openPicker(CROPPER_OPTIONS);
      if (image?.path) {
        setCroppedUri(image.path);
        setStep('bg');
      }
    } catch (e: any) {
      // The picker rejects with E_PICKER_CANCELLED on cancel; ignore.
      if (e?.code !== 'E_PICKER_CANCELLED') {
        alertActionFailed('이미지 선택 실패', e);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePickCamera = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const image = await ImageCropPicker.openCamera(CROPPER_OPTIONS);
      if (image?.path) {
        setCroppedUri(image.path);
        setStep('bg');
      }
    } catch (e: any) {
      if (e?.code !== 'E_PICKER_CANCELLED') {
        alertActionFailed('카메라 실행 실패', e);
      }
    } finally {
      setBusy(false);
    }
  };

  const completeWithCropped = (removed: boolean) => {
    if (!croppedUri) return;
    onComplete(croppedUri, { removedBackground: removed });
  };

  const handleRemoveBackground = async () => {
    if (!croppedUri || busy || bgRemoving) return;
    if (!BG_REMOVAL_AVAILABLE) return;
    setBgRemoving(true);
    setBgProgress(null);
    try {
      const result = await runRemoveBackground(croppedUri, (state) => setBgProgress(state));
      onComplete(result.uri, { removedBackground: true });
    } catch (e: any) {
      const reason = e?.message ?? '잠시 후 다시 시도해 주세요.';
      void dialog
        .confirm({
          title: '배경 제거 실패',
          message: `${reason}\n\n원본 이미지를 그대로 저장할까요?`,
          confirmText: '원본으로 저장',
        })
        .then((ok) => {
          if (ok) completeWithCropped(false);
        });
    } finally {
      setBgRemoving(false);
      setBgProgress(null);
    }
  };

  const handleKeepAsIs = () => {
    if (!croppedUri || busy || bgRemoving) return;
    setBusy(true);
    completeWithCropped(false);
  };

  const stepIndex = step === 'source' ? 0 : 1;
  const stepLabel = step === 'source' ? '이미지 선택' : '배경 정리';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} accessibilityLabel="닫기">
              <Icon name="close" size={20} color={ThemeA.ink} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.headerTitle}>새 스티커</Text>
              <Text style={styles.headerSub}>
                {stepIndex + 1} / 2 · {stepLabel}
              </Text>
            </View>
            <View style={{ width: 20 }} />
          </View>

          {step === 'source' ? (
            <View style={styles.body}>
              <View style={styles.preview}>
                <View style={styles.previewEmpty}>
                  <Icon name="image" size={48} color={ThemeA.muted} />
                  <Text style={styles.previewHint}>
                    선택한 이미지는 다음 화면에서 자른 뒤 스티커로 저장돼요
                  </Text>
                </View>
              </View>
              <View style={styles.sourceRow}>
                <Pressable
                  style={[styles.sourceBtn, busy && { opacity: 0.5 }]}
                  onPress={handlePickGallery}
                  disabled={busy}>
                  {busy ? (
                    <ActivityIndicator color={ThemeA.ink} />
                  ) : (
                    <>
                      <Icon name="image" size={18} color={ThemeA.ink} />
                      <Text style={styles.sourceBtnText}>갤러리</Text>
                    </>
                  )}
                </Pressable>
                <Pressable
                  style={[styles.sourceBtn, busy && { opacity: 0.5 }]}
                  onPress={handlePickCamera}
                  disabled={busy}>
                  {busy ? (
                    <ActivityIndicator color={ThemeA.ink} />
                  ) : (
                    <>
                      <Icon name="camera" size={18} color={ThemeA.ink} />
                      <Text style={styles.sourceBtnText}>촬영</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.body}>
              <View style={[styles.preview, { aspectRatio: croppedAspect }]}>
                {croppedUri ? (
                  <ExpoImage source={{ uri: croppedUri }} style={styles.previewImg} contentFit="contain" />
                ) : null}
              </View>
              <Text style={styles.bgPrompt}>배경을 어떻게 할까요?</Text>
              <View style={styles.bgRow}>
                <Pressable
                  style={[
                    styles.bgBtn,
                    (busy || bgRemoving || !BG_REMOVAL_AVAILABLE) && { opacity: 0.5 },
                  ]}
                  disabled={busy || bgRemoving || !BG_REMOVAL_AVAILABLE}
                  onPress={handleRemoveBackground}>
                  <Icon name="sparkle" size={18} color={ThemeA.peachDeep} />
                  <Text style={styles.bgBtnText}>배경 제거</Text>
                  {!BG_REMOVAL_AVAILABLE ? (
                    <Text style={styles.bgBtnHint}>곧 지원</Text>
                  ) : null}
                </Pressable>
                <Pressable
                  style={[styles.bgBtn, (busy || bgRemoving) && { opacity: 0.5 }]}
                  disabled={busy || bgRemoving}
                  onPress={handleKeepAsIs}>
                  <Icon name="check" size={18} color={ThemeA.ink} />
                  <Text style={styles.bgBtnText}>그대로 사용</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
      <BgRemoveProgressModal visible={bgRemoving} state={bgProgress} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: ThemeA.bg,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: Spacing.four,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: ThemeA.ink },
  headerSub: { fontSize: 11, color: ThemeA.ink2, marginTop: 2 },
  body: { gap: 16 },
  preview: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: Radii.xl,
    backgroundColor: ThemeA.bg2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImg: { width: '100%', height: '100%' },
  previewEmpty: { alignItems: 'center', gap: 8, padding: 24 },
  previewHint: { fontSize: 12, color: ThemeA.muted, textAlign: 'center' },
  sourceRow: { flexDirection: 'row', gap: 10 },
  sourceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  sourceBtnText: { fontSize: 14, fontWeight: '600', color: ThemeA.ink },
  bgPrompt: {
    fontSize: 14,
    color: ThemeA.ink2,
    textAlign: 'center',
  },
  bgRow: { flexDirection: 'row', gap: 10 },
  bgBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    gap: 6,
  },
  bgBtnText: { fontSize: 14, fontWeight: '700', color: ThemeA.ink },
  bgBtnHint: { fontSize: 10, color: ThemeA.muted },
});
