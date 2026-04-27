import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  frame: FrameSummary;
  onPress: () => void;
};

export function ExploreGridCard({ frame, onPress }: Props) {
  const h = frame.tall ? 280 : 170;
  return (
    <Pressable style={styles.card} onPress={onPress}>
      {frame.thumbnail ? (
        <ExpoImage
          source={frame.thumbnail}
          style={{ width: '100%', height: h }}
          contentFit="cover"
        />
      ) : (
        <PhotoPlaceholder w="100%" h={h} tone={frame.tone} radius={0} label={frame.layout} />
      )}
      <View style={{ padding: 10 }}>
        <Text style={styles.title}>{frame.title}</Text>
        {frame.author ? (
          <Text style={styles.author} numberOfLines={1}>{frame.author}</Text>
        ) : null}
        <Text style={styles.meta}>♡ {frame.likes}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  title: { fontSize: 12, fontWeight: '700', color: ThemeA.ink },
  author: { fontSize: 11, color: ThemeA.ink2, marginTop: 2 },
  meta: { fontSize: 10, color: ThemeA.ink2, marginTop: 2 },
});
