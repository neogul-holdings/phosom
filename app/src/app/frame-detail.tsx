import * as FileSystem from 'expo-file-system/legacy';
import { Image as ExpoImage } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isSignedIn } from '@/api/auth';
import { deleteFrame, toggleLike } from '@/api/frames';
import { useCurrentUser } from '@/api/session';
import { uploadFrame } from '@/api/uploadFrame';
import { FrameDetailActions } from '@/components/frame-detail/FrameDetailActions';
import { FrameStatsRow } from '@/components/frame-detail/FrameStatsRow';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { useFrameDetail } from '@/hooks/useFrameDetail';
import { toggleBookmark } from '@/lib/bookmarks';
import { CreateCanvasOp } from '@/lib/operations';
import { deletePreset, PRESETS_DIR } from '@/lib/preset';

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
  } = useFrameDetail({ presetId, presetPath });
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [askedUpload, setAskedUpload] = useState(false);
  const user = useCurrentUser();

  // Local-only preset: we have a pack on disk and the server has nothing
  // for it. presetPath that lives under the app's PRESETS_DIR is a user-
  // owned local frame (saved from the editor or imported). Bundled
  // presets resolve to a path under the app bundle and are read-only —
  // those should not be deletable.
  const isLocalUserPreset =
    !serverFrame && !!resolvedPath && resolvedPath.startsWith(PRESETS_DIR);
  const canDelete =
    (!!serverFrame && !!user && serverFrame.owner.id === user.id) || isLocalUserPreset;
  const canUpload = !!resolvedPath && !!loaded && !serverFrame && !!user;

  const handleToggleLike = async () => {
    if (!serverFrame) return;
    if (!(await isSignedIn())) {
      Alert.alert('로그인이 필요해요', '좋아요를 누르려면 먼저 로그인해 주세요.', [
        { text: '취소', style: 'cancel' },
        { text: '로그인', onPress: () => router.push('/login') },
      ]);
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
    } catch (e: any) {
      setServerFrame(prev);
      Alert.alert('좋아요 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
    }
  };

  const handleUpload = async () => {
    if (!loaded || !resolvedPath || uploading) return;
    if (!(await isSignedIn())) {
      Alert.alert('로그인이 필요해요', '게시하려면 먼저 로그인해 주세요.', [
        { text: '취소', style: 'cancel' },
        { text: '로그인', onPress: () => router.push('/login') },
      ]);
      return;
    }
    const canvasOp = loaded.preset.operations.find((o) => o.op === 'createCanvas') as
      | CreateCanvasOp
      | undefined;
    if (!canvasOp) {
      Alert.alert('게시 실패', '프레임 크기를 확인할 수 없어요.');
      return;
    }
    if (!loaded.thumbnailUri) {
      Alert.alert('게시 실패', '썸네일이 없어요. 에디터에서 다시 저장해 주세요.');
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
    } catch (e: any) {
      Alert.alert('게시 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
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
    Alert.alert(
      '온라인에 게시할까요?',
      `"${loaded!.preset.meta.name}" 프레임을 모두에게 공개합니다.`,
      [
        { text: '지금 게시', onPress: () => handleUpload() },
        { text: '나중에', style: 'cancel' },
      ],
    );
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

  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={ThemeA.accent} />
      </View>
    );
  }

  const { preset, thumbnailUri } = loaded;
  const canvas = preset.operations.find((o) => o.op === 'createCanvas') as CreateCanvasOp | undefined;
  const aspectRatio = canvas ? canvas.width / canvas.height : 1;

  const editFrame = () => {
    if (!resolvedPath) return;
    router.push({ pathname: '/editor', params: { presetPath: resolvedPath } });
  };

  const shootFrame = () => {
    if (!resolvedPath) return;
    router.push({
      pathname: '/camera-session',
      params: { presetPath: resolvedPath, title: preset.meta.name },
    });
  };

  const handleDelete = () => {
    if (deleting) return;
    if (!serverFrame && !isLocalUserPreset) return;
    const targetName = serverFrame?.name ?? preset.meta.name;
    Alert.alert(
      '프레임 삭제',
      `"${targetName}"을(를) 삭제할까요? 되돌릴 수 없어요.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (serverFrame) {
                await deleteFrame(serverFrame.id);
              } else if (resolvedPath) {
                await deletePreset(resolvedPath);
              }
              router.back();
            } catch (e: any) {
              Alert.alert('삭제 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const exportFrame = async () => {
    if (!resolvedPath) return;
    try {
      const safeName = preset.meta.name.replace(/[^\p{L}\p{N} _-]+/gu, '_').trim() || 'frame';
      const dest = `${FileSystem.cacheDirectory}${safeName}.frame.preset`;
      await FileSystem.copyAsync({ from: resolvedPath, to: dest });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('공유 불가', '이 기기에서는 파일 공유를 지원하지 않아요.');
        return;
      }
      await Sharing.shareAsync(dest, {
        mimeType: 'application/octet-stream',
        dialogTitle: '프레임 내보내기',
        UTI: 'public.data',
      });
    } catch (e: any) {
      Alert.alert('내보내기 실패', e?.message ?? '알 수 없는 오류');
    }
  };

  const updatedDate = new Date(preset.meta.updatedAt).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, paddingTop: insets.top }}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <Icon name="chevron-left" size={18} color={ThemeA.ink} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>{preset.meta.name}</Text>
        <Pressable
          style={styles.iconBtn}
          onPress={handleToggleBookmark}
          accessibilityLabel={bookmarked ? '책갈피 해제' : '책갈피 추가'}>
          <Icon
            name={bookmarked ? 'bookmark-fill' : 'bookmark'}
            size={18}
            color={bookmarked ? ThemeA.accent : ThemeA.ink}
          />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ padding: Spacing.five }}>
          {thumbnailUri ? (
            <ExpoImage
              source={{ uri: thumbnailUri }}
              style={{ width: '100%', aspectRatio, borderRadius: Radii.xl }}
              contentFit="cover"
            />
          ) : (
            <View style={{ width: '100%', aspectRatio, borderRadius: Radii.xl, backgroundColor: ThemeA.bg2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="image" size={48} color={ThemeA.muted} />
            </View>
          )}
        </View>

        <View style={{ paddingHorizontal: Spacing.five, gap: 6 }}>
          <Text style={styles.frameName}>{preset.meta.name}</Text>
          {(serverFrame?.owner.name || preset.meta.author) ? (
            <View style={styles.authorRow}>
              <Icon name="user" size={13} color={ThemeA.ink2} />
              <Text style={styles.frameAuthor}>
                {serverFrame?.owner.name ?? preset.meta.author}
              </Text>
            </View>
          ) : null}
          {preset.meta.description ? (
            <Text style={styles.frameDesc}>{preset.meta.description}</Text>
          ) : (
            <Text style={[styles.frameDesc, { color: ThemeA.muted }]}>설명이 없어요</Text>
          )}
          <Text style={styles.frameDate}>{updatedDate} 수정</Text>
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
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameName: { fontSize: 22, fontWeight: '700', color: ThemeA.ink },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  frameAuthor: { fontSize: 13, color: ThemeA.ink2, fontWeight: '500' },
  frameDesc: { fontSize: 14, color: ThemeA.ink2, lineHeight: 20, marginTop: 4 },
  frameDate: { fontSize: 11, color: ThemeA.muted, marginTop: 4 },
});
