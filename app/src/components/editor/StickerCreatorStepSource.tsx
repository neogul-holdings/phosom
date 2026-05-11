// Source step of the sticker creator wizard — empty preview placeholder
// + gallery/camera buttons. Dumb component: the container owns the
// `busy` flag and the picker invocations, this view just renders.

import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  /** True while a picker invocation is in flight; disables both buttons
      and dims their color so rapid taps can't double-fire the picker. */
  busy: boolean;
  onPickGallery: () => void;
  onPickCamera: () => void;
};

export function StickerCreatorStepSource({ busy, onPickGallery, onPickCamera }: Props) {
  return (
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
          onPress={onPickGallery}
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
          onPress={onPickCamera}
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
  );
}

const styles = StyleSheet.create({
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
});
