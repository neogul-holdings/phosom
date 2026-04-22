import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CapturedPhoto,
  FrameSummary,
  MockAPI,
  UserProfile,
} from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, Spacing, ThemeA, Tone, TonePairs } from '@/constants/theme';

type TabId = 'frames' | 'photos' | 'saved';
const TABS: { id: TabId; label: string }[] = [
  { id: 'frames', label: '내 프레임' },
  { id: 'photos', label: '촬영한 사진' },
  { id: 'saved', label: '저장함' },
];

export default function MyPage() {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tab, setTab] = useState<TabId>('frames');
  const [frames, setFrames] = useState<FrameSummary[]>([]);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [saved, setSaved] = useState<FrameSummary[]>([]);

  useEffect(() => {
    MockAPI.getProfile().then(setProfile);
    MockAPI.getMyFrames().then(setFrames);
    MockAPI.getMyShots().then(setPhotos);
    MockAPI.getSaved().then(setSaved);
  }, []);

  const tiles: { id: string; tone: Tone; isNew?: boolean }[] =
    tab === 'frames'
      ? frames.map((f) => ({ id: f.id, tone: f.tone }))
      : tab === 'photos'
        ? photos.map((p) => ({ id: p.id, tone: p.tone, isNew: p.isNew }))
        : saved.map((s) => ({ id: s.id, tone: s.tone }));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
      showsVerticalScrollIndicator={false}>
      <View style={styles.topBar}>
        <Text style={styles.title}>마이페이지</Text>
        <Pressable style={styles.iconBtn}>
          <Icon name="settings" size={18} color={ThemeA.ink} />
        </Pressable>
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
                <ProfileStat n={profile.counts.frames} label="프레임" />
                <ProfileStat n={profile.counts.saved} label="저장" />
                <ProfileStat n={profile.counts.shots} label="촬영" />
              </View>
            </View>
          </View>
        </View>
      )}

      {/* stat cards */}
      {profile && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five, flexDirection: 'row', gap: 10 }}>
          <StatCard num={profile.counts.frames} label="만든 프레임" />
          <StatCard num={profile.counts.saved} label="저장함" />
          <StatCard num={profile.counts.shots} label="촬영 수" />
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
        {tiles.map((tile) => (
          <View key={tile.id} style={{ width: '31.7%', aspectRatio: 3 / 4, position: 'relative' }}>
            <PhotoPlaceholder w="100%" h="100%" tone={tile.tone} radius={10} />
            {tile.isNew && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>NEW</Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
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
  newBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  newBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
});
