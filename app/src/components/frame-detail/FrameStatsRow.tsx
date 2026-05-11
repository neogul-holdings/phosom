import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Frame } from '@/online';
import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  frame: Frame;
  onToggleLike: () => void;
};

export function FrameStatsRow({ frame, onToggleLike }: Props) {
  // downloadCount는 Frame 타입에 deprecated로 명시되어 있고 메인 서버는
  // 더 이상 추적하지 않는 always-0 metric이라 칩 노출에서 제외. 좋아요만
  // 표시해 사용자에게 의미 있는 정보만 남긴다.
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
