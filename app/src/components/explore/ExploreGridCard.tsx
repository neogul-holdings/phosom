import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  frame: FrameSummary;
  onPress: () => void;
  /** When true, render the thumbnail inside a 1:1 square slot with
     contentFit='contain' instead of the variable-height cover layout.
     Used by the sticker grid — stickers are transparent PNGs that
     should sit inside their own box rather than crop-fill the card. */
  square?: boolean;
};

export function ExploreGridCard({ frame, onPress, square = false }: Props) {
  const h = frame.tall ? 280 : 170;
  return (
    <Pressable style={styles.card} onPress={onPress}>
      {frame.thumbnail ? (
        <View style={square ? styles.squareSlot : { width: '100%', height: h }}>
          <ExpoImage
            source={frame.thumbnail}
            style={{ width: '100%', height: '100%' }}
            contentFit={square ? 'contain' : 'cover'}
          />
        </View>
      ) : (
        <PhotoPlaceholder w="100%" h={h} tone={frame.tone} radius={0} label={frame.layout} />
      )}
      <View style={{ padding: 10 }}>
        <Text style={styles.title}>{frame.title}</Text>
        {frame.author ? (
          <Text style={styles.author} numberOfLines={1}>{frame.author}</Text>
        ) : null}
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
  squareSlot: {
    width: '100%',
    aspectRatio: 1,
    padding: 8,
  },
  title: { fontSize: 12, fontWeight: '700', color: ThemeA.ink },
  author: { fontSize: 11, color: ThemeA.ink2, marginTop: 2 },
});
