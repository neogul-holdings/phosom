import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Frame } from '@/api/frames';
import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  frame: Frame;
  onToggleLike: () => void;
};

export function FrameStatsRow({ frame, onToggleLike }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        style={styles.chip}
        onPress={onToggleLike}
        accessibilityLabel={frame.likedByMe ? '좋아요 해제' : '좋아요'}>
        <Icon
          name={frame.likedByMe ? 'heart-fill' : 'heart'}
          size={14}
          color={frame.likedByMe ? ThemeA.accent : ThemeA.ink2}
        />
        <Text style={styles.text}>{frame.likeCount}</Text>
      </Pressable>
      <View style={styles.chip}>
        <Icon name="download" size={14} color={ThemeA.ink2} />
        <Text style={styles.text}>{frame.downloadCount}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: {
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
  text: { fontSize: 12, color: ThemeA.ink, fontWeight: '600' },
});
