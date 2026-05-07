import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OfflineBanner, type Frame } from '@/online';
import { FrameStatsRow } from '@/components/frame-detail/FrameStatsRow';
import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  name: string;
  author: string;
  description: string;
  updatedDate: string;
  online: boolean;
  serverFrame: Frame | null;
  showOfflineBanner: boolean;
  onToggleLike: () => void;
};

export function FrameDetailMeta({
  name,
  author,
  description,
  updatedDate,
  online,
  serverFrame,
  showOfflineBanner,
  onToggleLike,
}: Props) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.frameName}>{name}</Text>
      {author ? (
        <View style={styles.authorRow}>
          <Icon name="user" size={13} color={ThemeA.ink2} />
          <Text style={styles.frameAuthor}>{author}</Text>
        </View>
      ) : null}
      {description ? (
        <Text style={styles.frameDesc}>{description}</Text>
      ) : (
        <Text style={[styles.frameDesc, { color: ThemeA.muted }]}>설명이 없어요</Text>
      )}
      {updatedDate ? <Text style={styles.frameDate}>{updatedDate} 수정</Text> : null}
      {!online && showOfflineBanner ? (
        <OfflineBanner message="오프라인이라 좋아요와 게시는 잠시 쉬어가요." />
      ) : null}
      {serverFrame && <FrameStatsRow frame={serverFrame} onToggleLike={onToggleLike} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: Spacing.five, gap: 6 },
  frameName: { fontSize: 22, fontWeight: '700', color: ThemeA.ink },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  frameAuthor: { fontSize: 13, color: ThemeA.ink2, fontWeight: '500' },
  frameDesc: { fontSize: 14, color: ThemeA.ink2, lineHeight: 20, marginTop: 4 },
  frameDate: { fontSize: 11, color: ThemeA.muted, marginTop: 4 },
});
