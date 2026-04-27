import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  frame: FrameSummary;
  index: number;
  onPress: () => void;
};

export function EditorPickCard({ frame, index, onPress }: Props) {
  return (
    <Pressable style={{ width: 120 }} onPress={onPress}>
      {frame.thumbnail ? (
        <ExpoImage
          source={frame.thumbnail}
          style={{ width: 120, height: 160, borderRadius: Radii.lg }}
          contentFit="cover"
        />
      ) : (
        <PhotoPlaceholder w={120} h={160} tone={frame.tone} radius={Radii.lg} label={`pick-${index + 1}`} />
      )}
      <Text style={styles.title}>{frame.title}</Text>
      <Text style={styles.author}>{frame.author}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 12, fontWeight: '700', color: ThemeA.ink, marginTop: 6 },
  author: { fontSize: 11, color: ThemeA.ink2 },
});
