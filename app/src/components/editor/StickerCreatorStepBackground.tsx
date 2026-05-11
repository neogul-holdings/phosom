// Background step of the sticker creator wizard — cropped preview with
// optional pass badge + 배경제거/유지/리셋 버튼. Dumb component: the
// container owns busy/bgRemoving/bgPassCount and the RMBG / completion
// handlers, this view just renders.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  croppedUri: string | null;
  /** Decoded width/height ratio so the preview renders at the picker's
      freestyle aspect instead of being letterboxed in a square. */
  croppedAspect: number;
  /** Number of background-removal passes already applied. Drives the
      pass badge, button labels, and visibility of the reset link. */
  bgPassCount: number;
  /** Disables every action while a picker / completion is in flight. */
  busy: boolean;
  /** RMBG model is running — disables actions and shows the progress
      modal at the parent level. */
  bgRemoving: boolean;
  /** RMBG 1.4 only ships the Android pipeline today; iOS callers see
      the option labelled as "곧 지원" and the button stays disabled. */
  bgRemovalAvailable: boolean;
  onRemoveBackground: () => void;
  onKeepAsIs: () => void;
  onResetToOriginal: () => void;
};

export function StickerCreatorStepBackground({
  croppedUri,
  croppedAspect,
  bgPassCount,
  busy,
  bgRemoving,
  bgRemovalAvailable,
  onRemoveBackground,
  onKeepAsIs,
  onResetToOriginal,
}: Props) {
  return (
    <View style={styles.body}>
      <View style={[styles.preview, { aspectRatio: croppedAspect }]}>
        {croppedUri ? (
          <ExpoImage source={{ uri: croppedUri }} style={styles.previewImg} contentFit="contain" />
        ) : null}
        {bgPassCount > 0 ? (
          <View style={styles.passBadge}>
            <Icon name="sparkle" size={11} color="#fff" />
            <Text style={styles.passBadgeText}>
              {bgPassCount === 1 ? '배경 제거됨' : `배경 제거 ×${bgPassCount}회`}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.bgPrompt}>
        {bgPassCount === 0 ? '배경을 어떻게 할까요?' : '결과가 만족스러우신가요?'}
      </Text>
      <View style={styles.bgRow}>
        <Pressable
          style={[
            styles.bgBtn,
            (busy || bgRemoving || !bgRemovalAvailable) && { opacity: 0.5 },
          ]}
          disabled={busy || bgRemoving || !bgRemovalAvailable}
          onPress={onRemoveBackground}>
          <Icon name="sparkle" size={18} color={ThemeA.peachDeep} />
          <Text style={styles.bgBtnText}>
            {bgPassCount === 0 ? '배경 제거' : '한 번 더 제거'}
          </Text>
          {!bgRemovalAvailable ? <Text style={styles.bgBtnHint}>곧 지원</Text> : null}
        </Pressable>
        <Pressable
          style={[styles.bgBtn, (busy || bgRemoving) && { opacity: 0.5 }]}
          disabled={busy || bgRemoving}
          onPress={onKeepAsIs}>
          <Icon name="check" size={18} color={ThemeA.ink} />
          <Text style={styles.bgBtnText}>
            {bgPassCount === 0 ? '그대로 사용' : '이 결과로 사용'}
          </Text>
        </Pressable>
      </View>
      {bgPassCount > 0 ? (
        <Pressable
          onPress={onResetToOriginal}
          disabled={busy || bgRemoving}
          style={styles.resetLink}>
          <Text style={styles.resetLinkText}>원본으로 되돌리기</Text>
        </Pressable>
      ) : null}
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
  previewImg: { width: '100%', height: '100%' },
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
  passBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  passBadgeText: { color: '#fff', fontWeight: '700', fontSize: 11 },
  resetLink: {
    alignSelf: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  resetLinkText: {
    fontSize: 12,
    color: ThemeA.ink2,
    textDecorationLine: 'underline',
  },
});
