import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import type { DraftSummary } from '@/lib/drafts';

type Props = {
  drafts: DraftSummary[];
  onDelete: (id: string) => void;
};

/**
 * "이어서 작업하기" section rendered above the new-frame type cards.
 * Each draft card resumes the editor on tap; long-press opens a delete
 * confirmation handled by the parent.
 */
export function DraftsList({ drafts, onDelete }: Props) {
  if (drafts.length === 0) return null;

  const open = (id: string) => router.push({ pathname: '/editor', params: { draftId: id } });

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>이어서 작업하기</Text>
      <Text style={styles.sub}>마지막으로 멈춘 지점부터 다시 시작할 수 있어요</Text>
      <View style={{ gap: 10 }}>
        {drafts.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => open(d.id)}
            onLongPress={() => onDelete(d.id)}
            style={styles.card}>
            <View style={styles.iconWrap}>
              <Icon name="pen" size={20} color={ThemeA.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {d.name?.trim() ? d.name : '작성 중인 프레임'}
              </Text>
              <Text style={styles.meta}>
                {formatRelative(d.updatedAt)} · 요소 {d.operationCount - 1}개
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color={ThemeA.muted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function formatRelative(updatedAt: number): string {
  const diff = Date.now() - updatedAt;
  const m = Math.floor(diff / 60_000);
  if (m < 1) return '방금 전';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  return new Date(updatedAt).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.six,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
    marginBottom: 4,
  },
  sub: {
    fontSize: 12,
    color: ThemeA.ink2,
    marginBottom: Spacing.four,
  },
  card: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.xxl,
    borderWidth: 1,
    borderColor: ThemeA.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '700', color: ThemeA.ink, marginBottom: 2 },
  meta: { fontSize: 11, color: ThemeA.ink2 },
});
