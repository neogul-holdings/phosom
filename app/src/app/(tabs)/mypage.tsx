import * as DocumentPicker from 'expo-document-picker';
import { Image as ExpoImage } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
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

import { MockAPI, UserProfile } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPreviewModal } from '@/components/PhotoPreviewModal';
import { Radii, Spacing, ThemeA, TonePairs } from '@/constants/theme';
import { BookmarkRecord, bookmarkKey, listBookmarks } from '@/lib/bookmarks';
import { resolveBundledPresetUri } from '@/lib/bundledPresets';
import { CapturedPhotoRecord, deleteCapturedPhoto, listCapturedPhotos } from '@/lib/capturedPhotos';
import { importPreset, loadPreset, listPresets } from '@/lib/preset';

type LocalFrame = { presetPath: string; name: string; thumbnailUri?: string };
type BookmarkedFrame = {
  key: string;
  record: BookmarkRecord;
  name: string;
  thumbnailUri?: string;
  openParams: { presetId?: string; presetPath?: string };
};


type TabId = 'frames' | 'photos' | 'bookmarks';
const TABS: { id: TabId; label: string }[] = [
  { id: 'frames', label: '내 프레임' },
  { id: 'photos', label: '촬영한 사진' },
  { id: 'bookmarks', label: '책갈피' },
];

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<TabId>('frames');
  const [localFrames, setLocalFrames] = useState<LocalFrame[]>([]);
  const [photos, setPhotos] = useState<CapturedPhotoRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedFrame[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<CapturedPhotoRecord | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    MockAPI.getProfile().then(setProfile);
  }, []);

  const reloadLocalFrames = useCallback(async () => {
    const paths = await listPresets();
    const settled = await Promise.allSettled(
      paths.map(async (path) => {
        const loaded = await loadPreset(path);
        return { presetPath: path, name: loaded.preset.meta.name, thumbnailUri: loaded.thumbnailUri };
      }),
    );
    setLocalFrames(
      settled
        .filter((r) => r.status === 'fulfilled')
        .map((r) => (r as PromiseFulfilledResult<LocalFrame>).value)
        .reverse(),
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

  // Reload local frames + captured photos + bookmarks whenever this tab gains focus
  useFocusEffect(
    useCallback(() => {
      reloadLocalFrames();
      listCapturedPhotos().then(setPhotos);
      loadBookmarks().then(setBookmarks);
    }, [reloadLocalFrames]),
  );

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
          <Pressable style={styles.iconBtn}>
            <Icon name="settings" size={18} color={ThemeA.ink} />
          </Pressable>
        </View>
      </View>

      {profile && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <View style={styles.profileCard}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: TonePairs[profile.avatarTone][0],
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ fontSize: 26, color: ThemeA.ink, fontWeight: '500' }}>{profile.initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{profile.name}</Text>
              <Text style={styles.handle}>
                @{profile.handle} · {profile.memberSince} 가입
              </Text>
              <View style={{ flexDirection: 'row', gap: 14, marginTop: 8 }}>
                <ProfileStat n={localFrames.length} label="프레임" />
                <ProfileStat n={bookmarks.length} label="책갈피" />
                <ProfileStat n={photos.length} label="촬영" />
              </View>
            </View>
          </View>
        </View>
      )}

      {/* stat cards */}
      {profile && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five, flexDirection: 'row', gap: 10 }}>
          <StatCard num={localFrames.length} label="만든 프레임" />
          <StatCard num={bookmarks.length} label="책갈피" />
          <StatCard num={photos.length} label="촬영 수" />
        </View>
      )}

      {/* market link */}
      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Pressable style={styles.marketLink} onPress={() => router.push('/market')}>
          <View style={{ flex: 1 }}>
            <Text style={styles.marketTitle}>프레임 마켓</Text>
            <Text style={styles.marketSub}>에디터 픽 프레임을 구매하세요</Text>
          </View>
          <Icon name="store" size={22} color={ThemeA.ink} />
        </Pressable>
      </View>

      {/* tabs */}
      <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 16, borderBottomWidth: 1, borderBottomColor: ThemeA.line }}>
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

      {/* grid */}
      <View style={{ paddingHorizontal: Spacing.five, paddingTop: Spacing.four, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tab === 'frames' ? (
          localFrames.length === 0 ? (
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 40, gap: 8 }}>
              <Icon name="layers" size={32} color={ThemeA.muted} />
              <Text style={{ color: ThemeA.muted, fontSize: 13 }}>아직 만든 프레임이 없어요</Text>
            </View>
          ) : (
            localFrames.map((frame) => (
              <Pressable
                key={frame.presetPath}
                onPress={() => router.push({ pathname: '/frame-detail', params: { presetPath: frame.presetPath } })}
                style={{ width: '31.7%', aspectRatio: 3 / 4, borderRadius: 10, overflow: 'hidden', backgroundColor: ThemeA.bg2 }}>
                {frame.thumbnailUri ? (
                  <ExpoImage source={{ uri: frame.thumbnailUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                ) : (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="image" size={24} color={ThemeA.muted} />
                  </View>
                )}
                <View style={styles.frameTileLabel}>
                  <Text style={styles.frameTileName} numberOfLines={1}>{frame.name}</Text>
                </View>
              </Pressable>
            ))
          )
        ) : tab === 'photos' ? (
          photos.length === 0 ? (
            <View style={{ flex: 1, alignItems: 'center', paddingVertical: 40, gap: 8 }}>
              <Icon name="camera" size={32} color={ThemeA.muted} />
              <Text style={{ color: ThemeA.muted, fontSize: 13 }}>아직 촬영한 사진이 없어요</Text>
            </View>
          ) : (
            photos.map((photo) => (
              <Pressable
                key={photo.id}
                onPress={() => setPreviewPhoto(photo)}
                style={{ width: '31.7%', aspectRatio: 3 / 4, borderRadius: 10, overflow: 'hidden', backgroundColor: ThemeA.bg2 }}>
                <ExpoImage source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                {photo.presetName && (
                  <View style={styles.frameTileLabel}>
                    <Text style={styles.frameTileName} numberOfLines={1}>{photo.presetName}</Text>
                  </View>
                )}
              </Pressable>
            ))
          )
        ) : bookmarks.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', paddingVertical: 40, gap: 8 }}>
            <Icon name="bookmark" size={32} color={ThemeA.muted} />
            <Text style={{ color: ThemeA.muted, fontSize: 13 }}>아직 책갈피한 프레임이 없어요</Text>
          </View>
        ) : (
          bookmarks.map((bm) => (
            <Pressable
              key={bm.key}
              onPress={() => router.push({ pathname: '/frame-detail', params: bm.openParams })}
              style={{ width: '31.7%', aspectRatio: 3 / 4, borderRadius: 10, overflow: 'hidden', backgroundColor: ThemeA.bg2 }}>
              {bm.thumbnailUri ? (
                <ExpoImage source={{ uri: bm.thumbnailUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="image" size={24} color={ThemeA.muted} />
                </View>
              )}
              <View style={styles.frameTileLabel}>
                <Text style={styles.frameTileName} numberOfLines={1}>{bm.name}</Text>
              </View>
            </Pressable>
          ))
        )}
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

async function loadBookmarks(): Promise<BookmarkedFrame[]> {
  const records = await listBookmarks();
  const settled = await Promise.allSettled(
    records.map(async (record): Promise<BookmarkedFrame> => {
      const path =
        record.kind === 'bundled'
          ? await resolveBundledPresetUri(record.presetId)
          : record.presetPath;
      const loaded = await loadPreset(path);
      return {
        key: bookmarkKey(record),
        record,
        name: loaded.preset.meta.name,
        thumbnailUri: loaded.thumbnailUri,
        openParams:
          record.kind === 'bundled'
            ? { presetId: record.presetId }
            : { presetPath: record.presetPath },
      };
    }),
  );
  return settled
    .filter((r) => r.status === 'fulfilled')
    .map((r) => (r as PromiseFulfilledResult<BookmarkedFrame>).value);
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
  marketLink: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  marketTitle: { fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  marketSub: { fontSize: 12, color: ThemeA.ink2, marginTop: 2 },
  frameTileLabel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 6,
    paddingVertical: 5,
    backgroundColor: 'rgba(43,36,24,0.55)',
  },
  frameTileName: { color: '#fff', fontSize: 10, fontWeight: '600' },
});
