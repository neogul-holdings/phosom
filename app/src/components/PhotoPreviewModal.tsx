import { Image as ExpoImage } from 'expo-image';
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { Icon } from '@/components/Icon';
import { resolvePhotoUri, type CapturedPhotoRecord } from '@/lib/capturedPhotos';

type Props = {
  photo: CapturedPhotoRecord | null;
  onClose: () => void;
  onDelete?: (photo: CapturedPhotoRecord) => void;
  /** When provided, the modal renders a "지금 백업" button for rows
     that haven't been backed up yet AND have a serverFrameId on file
     (i.e. they were shot with a server frame). The caller drives the
     upload and updates the photo record. */
  onBackup?: (photo: CapturedPhotoRecord) => Promise<void>;
};

export function PhotoPreviewModal({ photo, onClose, onDelete, onBackup }: Props) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);
  const visible = photo !== null;

  const confirmDelete = () => {
    if (!photo || !onDelete) return;
    void dialog
      .confirm({
        title: '사진 삭제',
        message: photo.serverId
          ? '이 사진을 삭제하면 클라우드 백업도 함께 사라져요. 계속할까요?'
          : '이 사진을 삭제할까요?',
        confirmText: '삭제',
        destructive: true,
      })
      .then((ok) => {
        if (ok) onDelete(photo);
      });
  };

  const runBackup = async () => {
    if (!photo || !onBackup || busy) return;
    setBusy(true);
    try {
      await onBackup(photo);
    } finally {
      setBusy(false);
    }
  };

  // Manual-backup affordance only makes sense when:
  //   - the row isn't already backed up, AND
  //   - we know which server frame it belongs to (serverFrameId), AND
  //   - the caller wired up onBackup.
  // Otherwise (bundled/local frame, no callback) we hide the button so
  // the user doesn't see a permanently-failing action.
  const canBackup = !!photo && !photo.serverId && !!photo.serverFrameId && !!onBackup;
  const showBackedUpStatus = !!photo?.serverId;
  const uri = photo ? resolvePhotoUri(photo) : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        {photo && uri && (
          <ExpoImage
            source={{ uri }}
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

        {(showBackedUpStatus || canBackup) && (
          <View style={[styles.statusRow, { top: insets.top + 64 }]}>
            {showBackedUpStatus ? (
              <View style={styles.statusChip}>
                <Icon name="cloud" size={14} color="#fff" />
                <Text style={styles.statusText}>클라우드에 백업됨</Text>
              </View>
            ) : null}
            {canBackup ? (
              <Pressable
                onPress={runBackup}
                disabled={busy}
                style={[styles.backupBtn, busy && { opacity: 0.6 }]}>
                {busy ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Icon name="cloud-up" size={14} color="#fff" />
                )}
                <Text style={styles.backupBtnText}>{busy ? '백업 중…' : '지금 백업'}</Text>
              </Pressable>
            ) : null}
          </View>
        )}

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
  statusRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  statusText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  backupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(80,170,255,0.85)',
  },
  backupBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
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
