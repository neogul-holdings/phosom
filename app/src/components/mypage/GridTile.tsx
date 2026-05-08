import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

type Props = {
  name: string;
  thumbnailUri?: string;
  onPress: () => void;
  onLongPress?: () => void;
  showLabel?: boolean;
  /** Optional top-right overlay (e.g. cloud-backup badge). Caller
     supplies a fully-styled node — we just position it. */
  topRightBadge?: React.ReactNode;
};

export function GridTile({ name, thumbnailUri, onPress, onLongPress, showLabel = true, topRightBadge }: Props) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={styles.tile}>
      {thumbnailUri ? (
        <ExpoImage source={{ uri: thumbnailUri }} style={styles.image} contentFit="cover" />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Icon name="image" size={24} color={ThemeA.muted} />
        </View>
      )}
      {topRightBadge ? <View style={styles.topRight}>{topRightBadge}</View> : null}
      {showLabel && (
        <View style={styles.label}>
          <Text style={styles.labelText} numberOfLines={1}>{name}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '31%',
    aspectRatio: 3 / 4,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: ThemeA.bg2,
  },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 6,
    paddingVertical: 5,
    backgroundColor: 'rgba(43,36,24,0.55)',
  },
  labelText: { color: '#fff', fontSize: 10, fontWeight: '600' },
  topRight: {
    position: 'absolute',
    top: 6,
    right: 6,
  },
});
