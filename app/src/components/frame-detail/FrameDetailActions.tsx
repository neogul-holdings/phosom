import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const DOWNLOAD_NUDGE = '이 프레임으로 촬영하려면 먼저 다운로드해 주세요.';

type Props = {
  /** Frame 전용. 스티커 상세는 촬영 자체가 없어 호출 시 생략한다. */
  onShoot?: () => void;
  /** Frame 전용. 스티커는 외부 에디터에서 다시 편집할 흐름이 없다. */
  onEdit?: () => void;
  /** 다운로드 후 로컬 편집한 프레임을 원격 원본 상태로 되돌린다. */
  onRestore?: () => void;
  restoring?: boolean;
  onDelete?: () => void;
  canDelete?: boolean;
  deleting?: boolean;
  /** Delete 버튼 라벨. 기본은 "이 프레임 삭제" — 스티커 호출 시
      "이 스티커 삭제"처럼 도메인 명칭으로 바꿔 넘긴다. */
  deleteLabel?: string;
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
  onRestore,
  restoring,
  onDelete,
  canDelete,
  deleting,
  deleteLabel = '이 프레임 삭제',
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
  // 위에 다른 액션이 하나도 없으면 deleteWrap의 상단 디바이더가 무에서
  // 시작해 어색하다. 스티커 상세처럼 delete만 노출되는 케이스에서는
  // divider 없이 단순 가운데 정렬만 둔다.
  const hasMainActions =
    !!onShoot || !!onEdit || !!onUpload || (!isDownloaded && !!onDownload);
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
      {onShoot && (
        <Pressable
          style={[styles.shootBtn, blocked && styles.dimmed]}
          onPress={blocked ? handleBlocked : onShoot}>
          <Icon name="camera" size={18} color="#fff" />
          <Text style={styles.shootBtnText}>촬영하기</Text>
        </Pressable>
      )}
      {onEdit && (
        <Pressable
          style={[styles.editBtn, blocked && styles.dimmed]}
          onPress={blocked ? handleBlocked : onEdit}>
          <Icon name="pen" size={18} color={ThemeA.ink} />
          <Text style={styles.editBtnText}>수정하기</Text>
        </Pressable>
      )}
      {onRestore && (
        <Pressable
          style={[styles.editBtn, restoring && { opacity: 0.5 }]}
          onPress={onRestore}
          disabled={restoring}>
          {restoring ? (
            <ActivityIndicator color={ThemeA.ink} />
          ) : (
            <>
              <Icon name="rotate" size={18} color={ThemeA.ink} />
              <Text style={styles.editBtnText}>원본으로 되돌리기</Text>
            </>
          )}
        </Pressable>
      )}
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
      {canDelete && onDelete && (
        <View style={hasMainActions ? styles.deleteWrap : styles.deleteWrapStandalone}>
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
                <Text style={styles.deleteBtnText}>{deleteLabel}</Text>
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
  deleteWrapStandalone: {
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
