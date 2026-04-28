// Three-step wizard for creating a user sticker.
//
//   1. Source — pick from gallery or capture with the camera
//   2. Crop   — reuse CropModal to trim to the desired bounds
//   3. Background — keep the cropped image as-is, or strip the background
//
// The background-removal step is wired as a no-op placeholder for now;
// a real RMBG-1.4 integration lands in a later commit.

import * as ImagePicker from 'expo-image-picker';
import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { CropModal } from '@/components/editor/CropModal';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Step = 'source' | 'crop' | 'bg';

type Props = {
  visible: boolean;
  onClose: () => void;
  onComplete: (finalUri: string, options: { removedBackground: boolean }) => void;
};

export function StickerCreatorModal({ visible, onClose, onComplete }: Props) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('source');
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [croppedUri, setCroppedUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset every time the modal closes so the next open starts fresh.
  useEffect(() => {
    if (!visible) {
      setStep('source');
      setPickedUri(null);
      setCroppedUri(null);
      setBusy(false);
    }
  }, [visible]);

  const handlePickGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('권한이 필요해요', '갤러리 접근 권한을 허용해 주세요.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.[0]) return;
    setPickedUri(res.assets[0].uri);
  };

  const handlePickCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('권한이 필요해요', '카메라 접근 권한을 허용해 주세요.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.[0]) return;
    setPickedUri(res.assets[0].uri);
  };

  const proceedToCrop = () => {
    if (!pickedUri) return;
    setStep('crop');
  };

  const handleCropConfirm = (uri: string) => {
    setCroppedUri(uri);
    setStep('bg');
  };

  const handleCropClose = () => {
    // CropModal calls onConfirm and onClose back-to-back on a successful
    // crop, so we only fall back to the source step if confirm hasn't
    // already advanced to 'bg'. Functional update keeps us safe against
    // the batched setState ordering.
    setStep((current) => (current === 'crop' ? 'source' : current));
  };

  const finishWithBackground = (removeBackground: boolean) => {
    if (!croppedUri || busy) return;
    setBusy(true);
    // Real bg removal lands later; for now both branches commit the
    // cropped image as-is. The flag is forwarded so the outer caller
    // can record whether the user requested removal.
    onComplete(croppedUri, { removedBackground: removeBackground });
  };

  const stepIndex = step === 'source' ? 0 : step === 'crop' ? 1 : 2;
  const stepLabel = step === 'source' ? '이미지 선택' : step === 'crop' ? '자르기' : '배경 정리';

  return (
    <>
      <Modal
        visible={visible && step !== 'crop'}
        transparent
        animationType="slide"
        onRequestClose={onClose}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.header}>
              <Pressable onPress={onClose} accessibilityLabel="닫기">
                <Icon name="close" size={20} color={ThemeA.ink} />
              </Pressable>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={styles.headerTitle}>새 스티커</Text>
                <Text style={styles.headerSub}>
                  {stepIndex + 1} / 3 · {stepLabel}
                </Text>
              </View>
              <View style={{ width: 20 }} />
            </View>

            {step === 'source' ? (
              <View style={styles.body}>
                <View style={styles.preview}>
                  {pickedUri ? (
                    <ExpoImage source={{ uri: pickedUri }} style={styles.previewImg} contentFit="contain" />
                  ) : (
                    <View style={styles.previewEmpty}>
                      <Icon name="image" size={48} color={ThemeA.muted} />
                      <Text style={styles.previewHint}>갤러리에서 고르거나 새로 촬영해 주세요</Text>
                    </View>
                  )}
                </View>
                <View style={styles.sourceRow}>
                  <Pressable style={styles.sourceBtn} onPress={handlePickGallery}>
                    <Icon name="image" size={18} color={ThemeA.ink} />
                    <Text style={styles.sourceBtnText}>갤러리</Text>
                  </Pressable>
                  <Pressable style={styles.sourceBtn} onPress={handlePickCamera}>
                    <Icon name="camera" size={18} color={ThemeA.ink} />
                    <Text style={styles.sourceBtnText}>촬영</Text>
                  </Pressable>
                </View>
                <Pressable
                  style={[styles.primaryBtn, !pickedUri && { opacity: 0.4 }]}
                  onPress={proceedToCrop}
                  disabled={!pickedUri}>
                  <Text style={styles.primaryBtnText}>다음</Text>
                </Pressable>
              </View>
            ) : null}

            {step === 'bg' ? (
              <View style={styles.body}>
                <View style={styles.preview}>
                  {croppedUri ? (
                    <ExpoImage source={{ uri: croppedUri }} style={styles.previewImg} contentFit="contain" />
                  ) : null}
                </View>
                <Text style={styles.bgPrompt}>배경을 어떻게 할까요?</Text>
                <View style={styles.bgRow}>
                  <Pressable
                    style={[styles.bgBtn, busy && { opacity: 0.5 }]}
                    disabled={busy}
                    onPress={() => finishWithBackground(true)}>
                    {busy ? (
                      <ActivityIndicator color={ThemeA.ink} />
                    ) : (
                      <>
                        <Icon name="sparkle" size={18} color={ThemeA.peachDeep} />
                        <Text style={styles.bgBtnText}>배경 제거</Text>
                        <Text style={styles.bgBtnHint}>곧 도입</Text>
                      </>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.bgBtn, busy && { opacity: 0.5 }]}
                    disabled={busy}
                    onPress={() => finishWithBackground(false)}>
                    <Icon name="check" size={18} color={ThemeA.ink} />
                    <Text style={styles.bgBtnText}>그대로 사용</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <CropModal
        visible={visible && step === 'crop'}
        source={pickedUri ?? undefined}
        onClose={handleCropClose}
        onConfirm={handleCropConfirm}
      />
    </>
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
  primaryBtn: {
    backgroundColor: ThemeA.accent,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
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
