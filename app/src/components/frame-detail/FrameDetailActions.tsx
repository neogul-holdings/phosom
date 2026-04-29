import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  onShoot: () => void;
  onEdit: () => void;
  onExport: () => void;
  onDelete?: () => void;
  canDelete?: boolean;
  deleting?: boolean;
  onUpload?: () => void;
  canUpload?: boolean;
  uploading?: boolean;
};

export function FrameDetailActions({
  onShoot,
  onEdit,
  onExport,
  onDelete,
  canDelete,
  deleting,
  onUpload,
  canUpload,
  uploading,
}: Props) {
  return (
    <View style={styles.container}>
      <Pressable style={styles.shootBtn} onPress={onShoot}>
        <Icon name="camera" size={18} color="#fff" />
        <Text style={styles.shootBtnText}>촬영하기</Text>
      </Pressable>
      <Pressable style={styles.editBtn} onPress={onEdit}>
        <Icon name="pen" size={18} color={ThemeA.ink} />
        <Text style={styles.editBtnText}>수정하기</Text>
      </Pressable>
      {canUpload && onUpload && (
        <Pressable
          style={[styles.uploadBtn, uploading && { opacity: 0.5 }]}
          onPress={onUpload}
          disabled={uploading}>
          {uploading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Icon name="upload" size={18} color="#fff" />
              <Text style={styles.uploadBtnText}>온라인에 게시</Text>
            </>
          )}
        </Pressable>
      )}
      <Pressable style={styles.editBtn} onPress={onExport}>
        <Icon name="share" size={18} color={ThemeA.ink} />
        <Text style={styles.editBtnText}>파일로 내보내기</Text>
      </Pressable>
      {canDelete && onDelete && (
        <Pressable
          style={[styles.deleteBtn, deleting && { opacity: 0.5 }]}
          onPress={onDelete}
          disabled={deleting}>
          {deleting ? (
            <ActivityIndicator color={ThemeA.danger} />
          ) : (
            <>
              <Icon name="trash" size={18} color={ThemeA.danger} />
              <Text style={styles.deleteBtnText}>삭제하기</Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: Spacing.five, paddingTop: Spacing.six, gap: 12 },
  shootBtn: {
    backgroundColor: ThemeA.accent,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shootBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  editBtn: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  editBtnText: { color: ThemeA.ink, fontWeight: '700', fontSize: 15 },
  uploadBtn: {
    backgroundColor: ThemeA.peachDeep,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  deleteBtn: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: ThemeA.danger,
  },
  deleteBtnText: { color: ThemeA.danger, fontWeight: '700', fontSize: 15 },
});
