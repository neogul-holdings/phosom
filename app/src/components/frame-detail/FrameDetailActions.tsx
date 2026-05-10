import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const DOWNLOAD_NUDGE = '이 프레임으로 촬영하려면 먼저 다운로드해 주세요.';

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
  /**
   * Shown when the server preset zip has not been downloaded yet. While
   * false, shoot/edit/export remain visible but are dimmed and route
   * taps to {@link onPresetActionBlocked} instead of running.
   */
  isDownloaded?: boolean;
  /** Visible only on server frames whose bytes aren't on disk yet. */
  onDownload?: () => void;
  downloading?: boolean;
  /** Tap handler for the dimmed preset-dependent buttons. */
  onPresetActionBlocked?: () => void;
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
  isDownloaded = true,
  onDownload,
  downloading,
  onPresetActionBlocked,
}: Props) {
  const blocked = !isDownloaded;
  const handleBlocked = () => onPresetActionBlocked?.();
  return (
    <View style={styles.container}>
      {!isDownloaded && onDownload && (
        <View style={{ gap: 8 }}>
          <Text style={styles.downloadNudge}>{DOWNLOAD_NUDGE}</Text>
          <Pressable
            style={[styles.downloadBtn, downloading && { opacity: 0.5 }]}
            onPress={onDownload}
            disabled={downloading}>
            {downloading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Icon name="download" size={18} color="#fff" />
                <Text style={styles.downloadBtnText}>다운로드</Text>
              </>
            )}
          </Pressable>
        </View>
      )}
      <Pressable
        style={[styles.shootBtn, blocked && styles.dimmed]}
        onPress={blocked ? handleBlocked : onShoot}>
        <Icon name="camera" size={18} color="#fff" />
        <Text style={styles.shootBtnText}>촬영하기</Text>
      </Pressable>
      <Pressable
        style={[styles.editBtn, blocked && styles.dimmed]}
        onPress={blocked ? handleBlocked : onEdit}>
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
      <Pressable
        style={[styles.editBtn, blocked && styles.dimmed]}
        onPress={blocked ? handleBlocked : onExport}>
        <Icon name="share" size={18} color={ThemeA.ink} />
        <Text style={styles.editBtnText}>파일로 내보내기</Text>
      </Pressable>
      {canDelete && onDelete && (
        <View style={styles.deleteWrap}>
          <Pressable
            style={[styles.deleteBtn, deleting && { opacity: 0.5 }]}
            onPress={onDelete}
            disabled={deleting}
            hitSlop={8}>
            {deleting ? (
              <ActivityIndicator color={ThemeA.danger} />
            ) : (
              <>
                <Icon name="trash" size={14} color={ThemeA.danger} />
                <Text style={styles.deleteBtnText}>이 프레임 삭제</Text>
              </>
            )}
          </Pressable>
        </View>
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
  downloadBtn: {
    backgroundColor: ThemeA.accent,
    borderRadius: Radii.pill,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  downloadBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  downloadNudge: {
    fontSize: 12,
    color: ThemeA.ink2,
    textAlign: 'center',
    lineHeight: 17,
  },
  deleteWrap: {
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
    alignItems: 'center',
  },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteBtnText: { color: ThemeA.danger, fontWeight: '600', fontSize: 13 },
  dimmed: { opacity: 0.4 },
});
