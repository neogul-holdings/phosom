import * as DocumentPicker from 'expo-document-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteFrame, listMyFrames, type Frame } from '@/api/frames';
import { signOut, useCurrentUser } from '@/api/session';
import { Icon } from '@/components/Icon';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { EmptyState } from '@/components/mypage/EmptyState';
import { GridTile } from '@/components/mypage/GridTile';
import { Radii, Spacing, ThemeA, Tone, TonePairs } from '@/constants/theme';
import { BookmarkedFrame, listBookmarkedFrames } from '@/lib/bookmarkedFrames';
import { CapturedPhotoRecord, deleteCapturedPhoto, listCapturedPhotos } from '@/lib/capturedPhotos';
import { importPreset, loadPreset } from '@/lib/preset';
import { reconcileIndex } from '@/lib/presetIndex';

type LocalFrame = { presetPath: string; name: string; thumbnailUri?: string };

type TabId = 'frames' | 'photos' | 'bookmarks';
const TABS: { id: TabId; label: string }[] = [
  { id: 'frames', label: '내 프레임' },
  { id: 'photos', label: '촬영한 사진' },
  { id: 'bookmarks', label: '책갈피' },
];

const AVATAR_TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

function toneForId(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function initialFor(name: string): string {
  return name.trim().charAt(0) || '·';
}

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: TabId }>();
  const user = useCurrentUser();
  const [tab, setTab] = useState<TabId>(
    params.tab && ['frames', 'photos', 'bookmarks'].includes(params.tab) ? params.tab : 'frames',
  );

  useEffect(() => {
    if (params.tab && ['frames', 'photos', 'bookmarks'].includes(params.tab)) {
      setTab(params.tab);
    }
  }, [params.tab]);
  const [localFrames, setLocalFrames] = useState<LocalFrame[]>([]);
  const [myFrames, setMyFrames] = useState<Frame[] | null>(null);
  const [photos, setPhotos] = useState<CapturedPhotoRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedFrame[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const [importing, setImporting] = useState(false);

  const reloadLocalFrames = useCallback(async () => {
    const entries = await reconcileIndex();
    setLocalFrames(
      entries.map((e) => ({
        presetPath: e.presetPath,
        name: e.name,
        thumbnailUri: e.thumbnailUri,
      })),
    );
  }, []);

  const handleImportPreset = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      if (!asset.name.endsWith('.frame.preset')) {
        Alert.alert('가져오기 실패', '.frame.preset 파일만 가져올 수 있어요.');
        return;
      }
      const path = await importPreset(asset.uri);
      await reloadLocalFrames();
      setTab('frames');
      const loaded = await loadPreset(path);
      Alert.alert('가져오기 완료', `"${loaded.preset.meta.name}" 프레임이 추가되었어요.`);
    } catch (e: any) {
      Alert.alert('가져오기 실패', e?.message ?? '알 수 없는 오류');
    } finally {
      setImporting(false);
    }
  }, [importing, reloadLocalFrames]);

  useFocusEffect(
    useCallback(() => {
      reloadLocalFrames();
      listCapturedPhotos().then(setPhotos);
      listBookmarkedFrames().then(setBookmarks);
      if (user) {
        // Server frames owned by the caller. A failure (token expired,
        // offline) falls back to the local list rather than blanking the tab.
        listMyFrames({ size: 50 })
          .then((p) => setMyFrames(p.items))
          .catch((err) => {
            console.warn('mypage: mine fetch failed', err);
            setMyFrames(null);
          });
      } else {
        setMyFrames(null);
      }
    }, [reloadLocalFrames, user]),
  );

  const openFrameDetail = (params: { presetId?: string; presetPath?: string }) =>
    router.push({ pathname: '/frame-detail', params });

  const confirmDeleteMyFrame = (frame: Frame) => {
    Alert.alert(
      '프레임 삭제',
      `"${frame.name}"을(를) 삭제할까요? 되돌릴 수 없어요.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            // Optimistic drop — if the server rejects we refetch to restore.
            setMyFrames((prev) => (prev ? prev.filter((f) => f.id !== frame.id) : prev));
            try {
              await deleteFrame(frame.id);
            } catch (e: any) {
              Alert.alert('삭제 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
              listMyFrames({ size: 50 })
                .then((p) => setMyFrames(p.items))
                .catch(() => {});
            }
          },
        },
      ],
    );
  };

  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: ThemeA.bg }}
        contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
        showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.title}>마이페이지</Text>
          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <Pressable
              style={styles.iconBtn}
              onPress={handleImportPreset}
              disabled={importing}
              accessibilityLabel="프레임 가져오기">
              <Icon name="download" size={18} color={importing ? ThemeA.muted : ThemeA.ink} />
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                if (!user) {
                  router.push('/login');
                  return;
                }
                Alert.alert('로그아웃', '정말 로그아웃할까요?', [
                  { text: '취소', style: 'cancel' },
                  { text: '로그아웃', style: 'destructive', onPress: () => signOut() },
                ]);
              }}
              accessibilityLabel={user ? '로그아웃' : '로그인'}>
              <Icon name={user ? 'settings' : 'user'} size={18} color={ThemeA.ink} />
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          {user ? (
            <View style={styles.profileCard}>
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: TonePairs[toneForId(user.id)][0],
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}>
                <Text style={{ fontSize: 26, color: ThemeA.ink, fontWeight: '500' }}>
                  {initialFor(user.name)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{user.name}</Text>
                <Text style={styles.handle}>{user.email}</Text>
                <View style={{ flexDirection: 'row', gap: 14, marginTop: 8 }}>
                  <ProfileStat n={myFrames?.length ?? 0} label="프레임" />
                  <ProfileStat n={bookmarks.length} label="책갈피" />
                  <ProfileStat n={photos.length} label="촬영" />
                </View>
              </View>
            </View>
          ) : (
            <Pressable style={styles.signInCard} onPress={() => router.push('/login')}>
              <Icon name="user" size={22} color={ThemeA.ink} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>로그인이 필요해요</Text>
                <Text style={styles.handle}>프레임 업로드와 좋아요는 로그인 후 이용할 수 있어요.</Text>
              </View>
              <Icon name="chevron-right" size={16} color={ThemeA.ink2} />
            </Pressable>
          )}
        </View>

        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five, flexDirection: 'row', gap: 10 }}>
          <StatCard num={myFrames?.length ?? localFrames.length} label="만든 프레임" />
          <StatCard num={bookmarks.length} label="책갈피" />
          <StatCard num={photos.length} label="촬영 수" />
        </View>

        <View style={styles.tabs}>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 2,
                  borderBottomWidth: 2,
                  borderBottomColor: active ? ThemeA.accent : 'transparent',
                  marginBottom: -1,
                }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: active ? '700' : '500',
                    color: active ? ThemeA.ink : ThemeA.ink2,
                  }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.grid}>
          {tab === 'frames' && (() => {
            // Signed-in users see their server-hosted uploads; anonymous
            // (or offline) users fall back to the local preset index.
            if (myFrames && myFrames.length > 0) {
              return myFrames.map((frame) => (
                <GridTile
                  key={frame.id}
                  name={frame.name}
                  thumbnailUri={frame.thumbnailUrl}
                  onPress={() => openFrameDetail({ presetId: frame.id })}
                  onLongPress={() => confirmDeleteMyFrame(frame)}
                />
              ));
            }
            if (!user && localFrames.length > 0) {
              return localFrames.map((frame) => (
                <GridTile
                  key={frame.presetPath}
                  name={frame.name}
                  thumbnailUri={frame.thumbnailUri}
                  onPress={() => openFrameDetail({ presetPath: frame.presetPath })}
                />
              ));
            }
            return <EmptyState icon="layers" label="아직 만든 프레임이 없어요" />;
          })()}

          {tab === 'photos' &&
            (photos.length === 0 ? (
              <EmptyState icon="camera" label="아직 촬영한 사진이 없어요" />
            ) : (
              photos.map((photo) => (
                <GridTile
                  key={photo.id}
                  name={photo.presetName ?? ''}
                  thumbnailUri={photo.uri}
                  onPress={() => setPreviewPhoto(photo)}
                  showLabel={!!photo.presetName}
                />
              ))
            ))}

          {tab === 'bookmarks' &&
            (bookmarks.length === 0 ? (
              <EmptyState icon="bookmark" label="아직 책갈피한 프레임이 없어요" />
            ) : (
              bookmarks.map((bm) => (
                <GridTile
                  key={bm.key}
                  name={bm.name}
                  thumbnailUri={bm.thumbnailUri}
                  onPress={() => openFrameDetail(bm.openParams)}
                />
              ))
            ))}
        </View>
      </ScrollView>
      <PhotoPreviewModal
        photo={previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        onDelete={async (p) => {
          await deleteCapturedPhoto(p.id);
          setPreviewPhoto(null);
          setPhotos((prev) => prev.filter((x) => x.id !== p.id));
        }}
      />
    </>
  );
}

function ProfileStat({ n, label }: { n: number; label: string }) {
  return (
    <Text style={styles.profileStat}>
      <Text style={{ color: ThemeA.ink, fontWeight: '700' }}>{n}</Text> {label}
    </Text>
  );
}

function StatCard({ num, label }: { num: number; label: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statNum}>{num}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700', color: ThemeA.ink, letterSpacing: -0.5 },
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
  profileCard: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  signInCard: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xxl,
    padding: 18,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  name: { fontSize: 16, fontWeight: '700', color: ThemeA.ink, marginBottom: 2 },
  handle: { fontSize: 12, color: ThemeA.ink2 },
  profileStat: { fontSize: 12, color: ThemeA.ink2 },
  statCard: {
    flex: 1,
    backgroundColor: ThemeA.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
  },
  statNum: { fontSize: 20, fontWeight: '700', color: ThemeA.ink },
  statLabel: { fontSize: 10, color: ThemeA.ink2, marginTop: 2 },
  tabs: {
    paddingHorizontal: Spacing.five,
    flexDirection: 'row',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
  grid: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
