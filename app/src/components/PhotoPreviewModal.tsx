import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { Icon } from '@/components/Icon';
import { CapturedPhotoRecord } from '@/lib/capturedPhotos';
import { capturedPhotoUri } from '@/lib/paths';

type Props = {
  photo: CapturedPhotoRecord | null;
  onClose: () => void;
  onDelete?: (photo: CapturedPhotoRecord) => void;
};

export function PhotoPreviewModal({ photo, onClose, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const visible = photo !== null;

  const confirmDelete = () => {
    if (!photo || !onDelete) return;
    void dialog
      .confirm({
        title: '사진 삭제',
        message: '이 사진을 삭제할까요?',
        confirmText: '삭제',
        destructive: true,
      })
      .then((ok) => {
        if (ok) onDelete(photo);
      });
  };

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
            source={{ uri: capturedPhotoUri(photo.filename) }}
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

        {onDelete && (
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
            <Pressable style={styles.deleteBtn} onPress={confirmDelete} hitSlop={8}>
              <Icon name="trash" size={18} color="#fff" />
              <Text style={styles.deleteLabel}>삭제</Text>
            </Pressable>
          </View>
        )}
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
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    alignItems: 'center',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 78, 78, 0.9)',
  },
  deleteLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
