import { File, Paths } from 'expo-file-system';
import { Image as ExpoImage } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  deleteFrame,
  isSignedIn,
  OfflineBanner,
  toggleLike,
  uploadFrame,
  useCurrentUser,
  useFrameDetail,
  useOnlineStatus,
} from '@/online';
import { useDialog } from '@/components/dialog/DialogProvider';
import { FrameDetailActions } from '@/components/frame-detail/FrameDetailActions';
import { FrameStatsRow } from '@/components/frame-detail/FrameStatsRow';
import { Icon } from '@/components/Icon';
import { RoundIconButton } from '@/components/RoundIconButton';
import { useToast } from '@/components/toast/ToastProvider';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { toggleBookmark } from '@/lib/bookmarks';
import { alertActionFailed, confirmDeleteFrame, promptLogin } from '@/lib/dialogs';
import { getCanvasOp } from '@/lib/operations';
import { pickThumbnailFromGallery } from '@/lib/pickThumbnail';
import { deletePreset, packPreset, PRESETS_DIR } from '@/lib/preset';

export default function FrameDetail() {
  const insets = useSafeAreaInsets();
  const { presetPath, presetId, promptUpload } = useLocalSearchParams<{
    presetPath?: string;
    presetId?: string;
    promptUpload?: string;
  }>();
  const {
    loaded,
    resolvedPath,
    error,
    serverFrame,
    setServerFrame,
    bookmarked,
    setBookmarked,
    isServerFrame,
    isDownloaded,
    downloading,
    download,
  } = useFrameDetail({ presetId, presetPath });
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [askedUpload, setAskedUpload] = useState(false);
  // After updating the thumbnail we keep the picked URI here so the screen
  // shows the new image immediately. The extracted cache from useFrameDetail
  // would still hold the old file until the user re-enters the screen.
  const [thumbnailOverride, setThumbnailOverride] = useState<string | null>(null);
  const [updatingThumbnail, setUpdatingThumbnail] = useState(false);
  const user = useCurrentUser();
  const online = useOnlineStatus();
  const dialog = useDialog();
  const toast = useToast();

  // Local-only preset: we have a pack on disk and the server has nothing
  // for it. presetPath that lives under the app's PRESETS_DIR is a user-
  // owned local frame (saved from the editor or imported). Bundled
  // presets resolve to a path under the app bundle and are read-only —
  // those should not be deletable.
  const isLocalUserPreset =
    !serverFrame && !!resolvedPath && resolvedPath.startsWith(PRESETS_DIR);
  // A server-owned delete needs the network; a local-preset delete is
  // pure filesystem work and stays available offline.
  const canDelete =
    (!!serverFrame && !!user && serverFrame.owner.id === user.id && online) ||
    isLocalUserPreset;
  const canUpload = !!resolvedPath && !!loaded && !serverFrame && !!user && online;

  const handleToggleLike = async () => {
    if (!serverFrame) return;
    if (!online) {
      toast.show({ kind: 'info', message: '오프라인이라 좋아요는 잠시 쉬어가요.' });
      return;
    }
    if (!(await isSignedIn())) {
      promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
      return;
    }
    // Optimistic flip — reconcile with the server's authoritative count.
    const prev = serverFrame;
    const optimisticLiked = !(prev.likedByMe ?? false);
    setServerFrame({
      ...prev,
      likedByMe: optimisticLiked,
      likeCount: prev.likeCount + (optimisticLiked ? 1 : -1),
    });
    try {
      const res = await toggleLike(prev.id);
      setServerFrame((curr) =>
        curr ? { ...curr, likedByMe: res.liked, likeCount: res.likeCount } : curr,
      );
    } catch (e) {
      setServerFrame(prev);
      alertActionFailed('좋아요 실패', e);
    }
  };

  const handleUpload = async () => {
    if (!loaded || !resolvedPath || uploading) return;
    if (!(await isSignedIn())) {
      promptLogin('게시하려면 먼저 로그인해 주세요.');
      return;
    }
    const canvasOp = getCanvasOp(loaded.preset);
    if (!canvasOp) {
      void dialog.alert({ title: '게시 실패', message: '프레임 크기를 확인할 수 없어요.' });
      return;
    }
    if (!loaded.thumbnailUri) {
      void dialog.alert({
        title: '게시 실패',
        message: '썸네일이 없어요. 에디터에서 다시 저장해 주세요.',
      });
      return;
    }
    setUploading(true);
    try {
      const frame = await uploadFrame({
        presetUri: resolvedPath,
        thumbnailUri: loaded.thumbnailUri,
        name: loaded.preset.meta.name,
        description: loaded.preset.meta.description,
        width: canvasOp.width,
        height: canvasOp.height,
      });
      // The server now hosts the frame — drop the local copy so 내 프레임
      // doesn't show duplicate tiles.
      await deletePreset(resolvedPath).catch(() => {});
      router.replace({ pathname: '/frame-detail', params: { presetId: frame.id } });
    } catch (e) {
      alertActionFailed('게시 실패', e);
    } finally {
      setUploading(false);
    }
  };

  // After saving from the editor/register flow we land here with
  // promptUpload=1. Ask once whether to publish; "지금 게시" is listed
  // first so platforms that bold the leading button highlight it.
  useEffect(() => {
    if (askedUpload) return;
    if (promptUpload !== '1') return;
    if (!canUpload) return;
    setAskedUpload(true);
    void dialog
      .confirm({
        title: '온라인에 게시할까요?',
        message: `"${loaded!.preset.meta.name}" 프레임을 모두에게 공개합니다.`,
        confirmText: '지금 게시',
        cancelText: '나중에',
      })
      .then((ok) => {
        if (ok) void handleUpload();
      });
  }, [promptUpload, canUpload, askedUpload]);

  const handleToggleBookmark = async () => {
    const target = presetId
      ? { presetId }
      : presetPath
        ? { presetPath }
        : resolvedPath
          ? { presetPath: resolvedPath }
          : null;
    if (!target) return;
    const next = await toggleBookmark(target);
    setBookmarked(next);
  };

  const handleDownload = async () => {
    if (!online) {
      toast.show({ kind: 'info', message: '오프라인이라 다운로드는 잠시 쉬어가요.' });
      return;
    }
    try {
      await download();
      toast.show({ kind: 'success', message: '다운로드 완료' });
    } catch (e) {
      alertActionFailed('다운로드 실패', e);
    }
  };

  const handleBlockedAction = () => {
    toast.show({ kind: 'info', message: '먼저 다운로드해주세요.' });
  };

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: ThemeA.danger, textAlign: 'center' }}>{error}</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: ThemeA.ink2 }}>돌아가기</Text>
        </Pressable>
      </View>
    );
  }

  // Pre-download server frames render from `serverFrame` metadata only.
  // Bundled / local presets always have `loaded` populated by the time the
  // resolver returns, so the spinner is only shown while we wait for the
  // initial metadata or zip-extraction round.
  if (!loaded && !serverFrame) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={ThemeA.accent} />
      </View>
    );
  }

  const displayName = loaded?.preset.meta.name ?? serverFrame?.name ?? '';
  const displayDescription =
    loaded?.preset.meta.description ?? serverFrame?.description ?? '';
  const displayAuthor =
    serverFrame?.owner.name ?? loaded?.preset.meta.author ?? '';
  const dateSource = loaded?.preset.meta.updatedAt ?? serverFrame?.createdAt ?? null;
  const updatedDate = dateSource
    ? new Date(dateSource).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const canvas = loaded ? getCanvasOp(loaded.preset) : null;
  const aspectRatio = canvas
    ? canvas.width / canvas.height
    : serverFrame
      ? serverFrame.width / serverFrame.height
      : 1;
  const localThumbnail = loaded?.thumbnailUri ?? null;
  const remoteThumbnail = serverFrame?.thumbnailUrl ?? null;
  const displayThumbnail = thumbnailOverride ?? localThumbnail ?? remoteThumbnail;
  const canEditThumbnail = isLocalUserPreset && !!resolvedPath;
  // The check badge marks frames whose preset zip is locally available.
  // For server frames that means the explicit download has run; bundled
  // and local-user frames are always downloaded by definition.
  const showDownloadedBadge = !isServerFrame || isDownloaded;

  const editThumbnail = async () => {
    if (!canEditThumbnail || !resolvedPath || updatingThumbnail || !loaded) return;
    const newUri = await pickThumbnailFromGallery();
    if (!newUri) return;
    setUpdatingThumbnail(true);
    try {
      // Repack the existing preset zip with the new thumbnail. The preset
      // body is unchanged; only the thumbnail.png inside the archive is
      // replaced.
      await packPreset({ preset: loaded.preset, thumbnailUri: newUri });
      setThumbnailOverride(newUri);
    } catch (e) {
      alertActionFailed('썸네일 변경 실패', e);
    } finally {
      setUpdatingThumbnail(false);
    }
  };

  const editFrame = () => {
    if (!resolvedPath) return;
    router.push({ pathname: '/editor', params: { presetPath: resolvedPath } });
  };

  const shootFrame = () => {
    if (!resolvedPath) return;
    router.push({
      pathname: '/camera-session',
      params: { presetPath: resolvedPath, title: displayName },
    });
  };

  const handleDelete = () => {
    if (deleting) return;
    if (!serverFrame && !isLocalUserPreset) return;
    const targetName = serverFrame?.name ?? displayName;
    confirmDeleteFrame({
      name: targetName,
      onDelete: async () => {
        setDeleting(true);
        try {
          if (serverFrame) {
            await deleteFrame(serverFrame.id);
          } else if (resolvedPath) {
            await deletePreset(resolvedPath);
          }
          router.back();
        } catch (e) {
          alertActionFailed('삭제 실패', e);
        } finally {
          setDeleting(false);
        }
      },
    });
  };

  const exportFrame = async () => {
    if (!resolvedPath) return;
    try {
      const safeName = displayName.replace(/[^\p{L}\p{N} _-]+/gu, '_').trim() || 'frame';
      const destFile = new File(Paths.cache, `${safeName}.frame.preset`);
      if (destFile.exists) destFile.delete();
      new File(resolvedPath).copy(destFile);
      const dest = destFile.uri;
      if (!(await Sharing.isAvailableAsync())) {
        void dialog.alert({
          title: '공유 불가',
          message: '이 기기에서는 파일 공유를 지원하지 않아요.',
        });
        return;
      }
      await Sharing.shareAsync(dest, {
        mimeType: 'application/octet-stream',
        dialogTitle: '프레임 내보내기',
        UTI: 'public.data',
      });
    } catch (e) {
      alertActionFailed('내보내기 실패', e);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
      <View style={styles.topBar}>
        <RoundIconButton icon="chevron-left" onPress={() => router.back()} iconSize={18} />
        <Text style={styles.topTitle} numberOfLines={1}>{displayName}</Text>
        <RoundIconButton
          icon={bookmarked ? 'bookmark-fill' : 'bookmark'}
          onPress={handleToggleBookmark}
          accessibilityLabel={bookmarked ? '책갈피 해제' : '책갈피 추가'}
          color={bookmarked ? ThemeA.accent : ThemeA.ink}
          iconSize={18}
        />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ padding: Spacing.five }}>
          <Pressable
            onPress={canEditThumbnail ? editThumbnail : undefined}
            disabled={!canEditThumbnail || updatingThumbnail}
            style={{ width: '100%', aspectRatio, borderRadius: Radii.xl, overflow: 'hidden' }}>
            {displayThumbnail ? (
              <ExpoImage
                source={{ uri: displayThumbnail }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <View
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: ThemeA.bg2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Icon name="image" size={48} color={ThemeA.muted} />
              </View>
            )}
            {showDownloadedBadge && (
              <View
                style={styles.downloadedBadge}
                accessibilityLabel="다운로드됨">
                <Icon name="check" size={14} color="#fff" />
              </View>
            )}
            {canEditThumbnail && (
              <View style={styles.thumbEditBadge}>
                {updatingThumbnail ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Icon name="image" size={13} color="#fff" />
                    <Text style={styles.thumbEditText}>썸네일 변경</Text>
                  </>
                )}
              </View>
            )}
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: Spacing.five, gap: 6 }}>
          <Text style={styles.frameName}>{displayName}</Text>
          {displayAuthor ? (
            <View style={styles.authorRow}>
              <Icon name="user" size={13} color={ThemeA.ink2} />
              <Text style={styles.frameAuthor}>{displayAuthor}</Text>
            </View>
          ) : null}
          {displayDescription ? (
            <Text style={styles.frameDesc}>{displayDescription}</Text>
          ) : (
            <Text style={[styles.frameDesc, { color: ThemeA.muted }]}>설명이 없어요</Text>
          )}
          {updatedDate ? <Text style={styles.frameDate}>{updatedDate} 수정</Text> : null}
          {!online && (serverFrame || (presetId && !resolvedPath)) ? (
            <OfflineBanner message="오프라인이라 좋아요와 게시는 잠시 쉬어가요." />
          ) : null}
          {serverFrame && <FrameStatsRow frame={serverFrame} onToggleLike={handleToggleLike} />}
        </View>

        <FrameDetailActions
          onShoot={shootFrame}
          onEdit={editFrame}
          onExport={exportFrame}
          onDelete={handleDelete}
          canDelete={canDelete}
          deleting={deleting}
          onUpload={handleUpload}
          canUpload={canUpload}
          uploading={uploading}
          isDownloaded={!isServerFrame || isDownloaded}
          onDownload={isServerFrame && !isDownloaded ? handleDownload : undefined}
          downloading={downloading}
          onPresetActionBlocked={handleBlockedAction}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
  topTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: ThemeA.ink },
  frameName: { fontSize: 22, fontWeight: '700', color: ThemeA.ink },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  frameAuthor: { fontSize: 13, color: ThemeA.ink2, fontWeight: '500' },
  frameDesc: { fontSize: 14, color: ThemeA.ink2, lineHeight: 20, marginTop: 4 },
  frameDate: { fontSize: 11, color: ThemeA.muted, marginTop: 4 },
  thumbEditBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  thumbEditText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  downloadedBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ThemeA.accent,
  },
});
