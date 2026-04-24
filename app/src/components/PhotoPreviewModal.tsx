import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { CapturedPhotoRecord } from '@/lib/capturedPhotos';

type Props = {
  photo: CapturedPhotoRecord | null;
  onClose: () => void;
};

export function PhotoPreviewModal({ photo, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const visible = photo !== null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        {photo && (
          <ExpoImage
            source={{ uri: photo.uri }}
            style={styles.image}
            contentFit="contain"
          />
        )}

        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <Pressable style={styles.iconBtn} onPress={onClose} hitSlop={8}>
            <Icon name="close" size={20} color="#fff" />
          </Pressable>
          {photo?.presetName && (
            <Text style={styles.caption} numberOfLines={1}>
              {photo.presetName}
            </Text>
          )}
          <View style={{ width: 40 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    flex: 1,
    textAlign: 'center',
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
