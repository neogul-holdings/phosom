// Bottom-sheet for publishing a freshly-saved sticker to the main
// server. The local user_sticker is already on disk by the time this
// sheet opens; "건너뛰기" simply closes without an upload, and "게시"
// runs publishSticker (presigned PUT → POST /assets) before closing.
//
// We intentionally don't block the canvas drop — addSticker fires as
// soon as the StickerCreator wraps up, so the user always lands on
// the canvas with their new sticker placed regardless of whether they
// publish or not.

import { Image as ExpoImage } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssetVisibilitySelector } from '@/components/editor/AssetVisibilitySelector';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import type { AssetVisibility } from '@/online';

type Props = {
  visible: boolean;
  /** Local file URI of the sticker bytes — used for the preview only;
     the publish flow takes its own path argument. */
  previewUri: string | null;
  /** True while publishSticker is running. The caller drives this so
     the sheet can disable inputs without owning the upload. */
  publishing: boolean;
  onCancel: () => void;
  onPublish: (input: { title: string; isPublic: AssetVisibility }) => void;
};

export function StickerPublishSheet({
  visible,
  previewUri,
  publishing,
  onCancel,
  onPublish,
}: Props) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState<AssetVisibility>('PUBLIC');

  useEffect(() => {
    if (visible) {
      setTitle('');
      setVisibility('PUBLIC');
    }
  }, [visible]);

  const canSubmit = title.trim().length > 0 && !publishing;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 },
            ]}>
            <View style={styles.header}>
              <Pressable
                onPress={publishing ? undefined : onCancel}
                hitSlop={10}
                accessibilityLabel="닫기">
                <Icon name="close" size={20} color={ThemeA.ink} />
              </Pressable>
              <Text style={styles.headerTitle}>스티커 게시</Text>
              <View style={{ width: 20 }} />
            </View>

            <View style={styles.previewBox}>
              {previewUri ? (
                <ExpoImage
                  source={{ uri: previewUri }}
                  style={styles.previewImg}
                  contentFit="contain"
                />
              ) : null}
            </View>

            <View style={{ gap: 6 }}>
              <Text style={styles.label}>이름 *</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="예: 반짝이는 별"
                placeholderTextColor={ThemeA.muted}
                style={styles.input}
                editable={!publishing}
                returnKeyType="done"
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={styles.label}>공개 범위</Text>
              <AssetVisibilitySelector
                value={visibility}
                onChange={setVisibility}
                disabled={publishing}
              />
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={publishing ? undefined : onCancel}
                style={[styles.btn, styles.btnSecondary, publishing && { opacity: 0.5 }]}>
                <Text style={styles.btnSecondaryText}>건너뛰기</Text>
              </Pressable>
              <Pressable
                onPress={
                  canSubmit
                    ? () => onPublish({ title: title.trim(), isPublic: visibility })
                    : undefined
                }
                style={[styles.btn, styles.btnPrimary, !canSubmit && { opacity: 0.5 }]}>
                {publishing ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnPrimaryText}>게시</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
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
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  previewBox: {
    alignSelf: 'center',
    width: 140,
    height: 140,
    borderRadius: Radii.xl,
    backgroundColor: ThemeA.bg2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewImg: { width: '90%', height: '90%' },
  label: { fontSize: 12, color: ThemeA.ink2, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: ThemeA.line,
    borderRadius: Radii.md,
    backgroundColor: ThemeA.card,
    padding: 12,
    color: ThemeA.ink,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    backgroundColor: ThemeA.accent,
  },
  btnPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnSecondary: {
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  btnSecondaryText: { color: ThemeA.ink, fontSize: 15, fontWeight: '700' },
});
