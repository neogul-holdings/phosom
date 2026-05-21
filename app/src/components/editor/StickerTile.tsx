// Single tile in the sticker catalog grid. Shows a spinner while the
// asset is being downloaded + ingested into the AssetStore (parent
// passes `busy` to indicate that), otherwise renders the remote
// thumbnail.

import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { Radii, ThemeA } from '@/constants/theme';
import { type AssetItem } from '@/online';

type Props = {
  item: AssetItem;
  busy: boolean;
  onPick: (item: AssetItem) => void;
};

export function StickerTile({ item, busy, onPick }: Props) {
  return (
    <Pressable
      onPress={() => onPick(item)}
      disabled={busy}
      style={[styles.tile, busy && { opacity: 0.5 }]}>
      {busy ? (
        <ActivityIndicator color={ThemeA.muted} />
      ) : (
        <ExpoImage
          source={{ uri: item.imageUrl }}
          style={styles.tileImg}
          contentFit="contain"
          transition={120}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileImg: {
    width: '85%',
    height: '85%',
  },
});
