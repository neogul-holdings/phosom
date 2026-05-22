import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

import type { CamState } from '@/hooks/useCameraShutter';

type Props = {
  state: CamState;
  countdown: number | null;
  latestPhotoUri: string | null;
  /** Save pipeline in flight — disables the save button to block double-tap. */
  saving?: boolean;
  paddingBottom: number;
  onShutter: () => void;
  onSave: () => void;
  /** Tap on the left thumbnail / gallery shortcut. Parent decides
     whether to navigate immediately or guard mid-shoot progress. */
  onOpenGallery: () => void;
};

export function CameraShutterRow({
  state,
  countdown,
  latestPhotoUri,
  saving = false,
  paddingBottom,
  onShutter,
  onSave,
  onOpenGallery,
}: Props) {
  return (
    <View style={[styles.row, { paddingBottom }]}>
      <Pressable
        style={styles.circBtn}
        onPress={onOpenGallery}
        accessibilityLabel="촬영한 사진 보기">
        {latestPhotoUri ? (
          <ExpoImage source={{ uri: latestPhotoUri }} style={styles.circBtnThumb} contentFit="cover" />
        ) : (
          <Icon name="image" size={22} color="#fff" />
        )}
      </Pressable>
      <Pressable
        onPress={onShutter}
        disabled={state !== 'live' || countdown !== null}
        style={[
          styles.shutter,
          { backgroundColor: state === 'live' ? '#ff4e4e' : 'rgba(255,255,255,0.3)' },
        ]}
        accessibilityLabel="셔터">
        <View style={styles.shutterInner} />
      </Pressable>
      <Pressable
        style={[
          styles.circBtn,
          state === 'done' && { backgroundColor: ThemeA.accent },
          saving && { opacity: 0.5 },
        ]}
        onPress={state === 'done' && !saving ? onSave : undefined}
        disabled={state !== 'done' || saving}
        accessibilityLabel="촬영 완료 및 저장">
        <Icon name="check" size={22} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  circBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  circBtnThumb: { width: '100%', height: '100%' },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 28, height: 28, borderRadius: 6, backgroundColor: '#fff' },
});
