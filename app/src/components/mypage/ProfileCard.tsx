import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SessionUser } from '@/online';
import { Icon } from '@/components/Icon';
import { Radii, ThemeA, Tone, TonePairs } from '@/constants/theme';

const AVATAR_TONES: Tone[] = ['peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'rose'];

function toneForId(id: string): Tone {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function initialFor(name: string): string {
  return name.trim().charAt(0) || '·';
}

type Props = {
  user: SessionUser | null;
  frameCount: number;
  bookmarkCount: number;
  photoCount: number;
};

export function ProfileCard({ user, frameCount, bookmarkCount, photoCount }: Props) {
  if (!user) {
    return (
      <Pressable style={styles.signInCard} onPress={() => router.push('/login')}>
        <Icon name="user" size={22} color={ThemeA.ink} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>로그인이 필요해요</Text>
          <Text style={styles.handle}>프레임 업로드와 좋아요는 로그인 후 이용할 수 있어요.</Text>
        </View>
        <Icon name="chevron-right" size={16} color={ThemeA.ink2} />
      </Pressable>
    );
  }

  return (
    <Pressable
      style={styles.profileCard}
      onPress={() => {
        console.log('[phosom:user] mypage → profile-edit');
        router.push('/profile-edit');
      }}>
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
          <Stat n={frameCount} label="프레임" />
          <Stat n={bookmarkCount} label="책갈피" />
          <Stat n={photoCount} label="촬영" />
        </View>
      </View>
      <Icon name="chevron-right" size={16} color={ThemeA.ink2} />
    </Pressable>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <Text style={styles.profileStat}>
      <Text style={{ color: ThemeA.ink, fontWeight: '700' }}>{n}</Text> {label}
    </Text>
  );
}

const styles = StyleSheet.create({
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
});
