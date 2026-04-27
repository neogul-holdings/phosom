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
import { deleteFrame, getFrame, toggleLike, type Frame } from '@/api/frames';
import { resolveServerPresetUri } from '@/api/presetDownload';
import { useCurrentUser } from '@/api/session';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { isBookmarked, toggleBookmark } from '@/lib/bookmarks';
import { hasBundledPresetById, resolveBundledPresetUri } from '@/lib/bundledPresets';
import { CreateCanvasOp } from '@/lib/operations';
import { LoadedPreset, loadPreset } from '@/lib/preset';

export default function FrameDetail() {
  const insets = useSafeAreaInsets();
  const { presetPath, presetId } = useLocalSearchParams<{
    presetPath?: string;
    presetId?: string;
  }>();
  const [loaded, setLoaded] = useState<LoadedPreset | null>(null);
  const [resolvedPath, setResolvedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [serverFrame, setServerFrame] = useState<Frame | null>(null);
  const [deleting, setDeleting] = useState(false);
  const user = useCurrentUser();

  const isServerFrame = !!presetId && !hasBundledPresetById(presetId);
  const canDelete = !!serverFrame && !!user && serverFrame.owner.id === user.id;

  useEffect(() => {
    // Only server-hosted frames carry like/download counters. Bundled
    // presets render without the stats strip.
    if (!presetId || !isServerFrame) {
      setServerFrame(null);
      return;
    }
    let cancelled = false;
    getFrame(presetId)
      .then((f) => {
        if (!cancelled) setServerFrame(f);
      })
      .catch((err) => console.warn('frame-detail: metadata fetch failed', err));
    return () => {
      cancelled = true;
    };
  }, [presetId, isServerFrame]);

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

  useEffect(() => {
    const target = presetId ? { presetId } : presetPath ? { presetPath } : null;
    if (!target) return;
    isBookmarked(target).then(setBookmarked);
  }, [presetId, presetPath]);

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

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const path =
          presetPath ??
          (presetId
            ? hasBundledPresetById(presetId)
              ? await resolveBundledPresetUri(presetId)
              : await resolveServerPresetUri(presetId)
            : null);
        if (!path) return;
        const result = await loadPreset(path);
        if (cancelled) return;
        setResolvedPath(path);
        setLoaded(result);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? '불러오기 실패');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetPath, presetId]);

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
    if (!serverFrame || deleting) return;
    Alert.alert(
      '프레임 삭제',
      `"${serverFrame.name}"을(를) 삭제할까요? 되돌릴 수 없어요.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteFrame(serverFrame.id);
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
          {serverFrame && (
            <View style={styles.statsRow}>
              <Pressable
                style={styles.statChip}
                onPress={handleToggleLike}
                accessibilityLabel={serverFrame.likedByMe ? '좋아요 해제' : '좋아요'}>
                <Icon
                  name={serverFrame.likedByMe ? 'heart-fill' : 'heart'}
                  size={14}
                  color={serverFrame.likedByMe ? ThemeA.accent : ThemeA.ink2}
                />
                <Text style={styles.statText}>{serverFrame.likeCount}</Text>
              </Pressable>
              <View style={styles.statChip}>
                <Icon name="download" size={14} color={ThemeA.ink2} />
                <Text style={styles.statText}>{serverFrame.downloadCount}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingTop: Spacing.six, gap: 12 }}>
          <Pressable style={styles.shootBtn} onPress={shootFrame}>
            <Icon name="camera" size={18} color="#fff" />
            <Text style={styles.shootBtnText}>촬영하기</Text>
          </Pressable>
          <Pressable style={styles.editBtn} onPress={editFrame}>
            <Icon name="pen" size={18} color={ThemeA.ink} />
            <Text style={styles.editBtnText}>수정하기</Text>
          </Pressable>
          <Pressable style={styles.editBtn} onPress={exportFrame}>
            <Icon name="share" size={18} color={ThemeA.ink} />
            <Text style={styles.editBtnText}>파일로 내보내기</Text>
          </Pressable>
          {canDelete && (
            <Pressable
              style={[styles.deleteBtn, deleting && { opacity: 0.5 }]}
              onPress={handleDelete}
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
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  statText: { fontSize: 12, color: ThemeA.ink, fontWeight: '600' },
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
