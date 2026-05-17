// 탐색 화면 상단 "이번 주 에디터 픽" 가로 캐러셀 카드. 도메인은 Frame
// 직접. tone은 frameCardViewModel utility로 결정해 ExploreFramesGrid와
// 시각이 일치한다.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { toneForFrame } from '@/components/explore/frameCardViewModel';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, ThemeA } from '@/constants/theme';
import type { Frame } from '@/online';

type Props = {
  frame: Frame;
  index: number;
  onPress: () => void;
};

export function EditorPickCard({ frame, index, onPress }: Props) {
  return (
    <Pressable style={{ width: 120 }} onPress={onPress}>
      {frame.thumbnailUrl ? (
        <ExpoImage
          source={{ uri: frame.thumbnailUrl }}
          style={{ width: 120, height: 160, borderRadius: Radii.lg }}
          contentFit="cover"
        />
      ) : (
        <PhotoPlaceholder
          w={120}
          h={160}
          tone={toneForFrame(frame.id)}
          radius={Radii.lg}
          label={`pick-${index + 1}`}
        />
      )}
      <Text style={styles.title}>{frame.name}</Text>
      <Text style={styles.author}>{frame.owner.name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 12, fontWeight: '700', color: ThemeA.ink, marginTop: 6 },
  author: { fontSize: 11, color: ThemeA.ink2 },
});
