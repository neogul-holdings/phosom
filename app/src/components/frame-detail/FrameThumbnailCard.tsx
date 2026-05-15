import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  thumbnailUri: string | null;
  aspectRatio: number;
  showDownloadedBadge: boolean;
  canEditThumbnail: boolean;
  updatingThumbnail: boolean;
  onEditThumbnail: () => void;
  /** Image fit inside the card. Frames default to 'cover' (the
      thumbnail is rendered at the frame's aspect ratio so cover does
      not crop). Stickers pass 'contain' — their transparent-PNG body
      should sit inside the card rather than crop-fill it. */
  contentFit?: 'cover' | 'contain';
};

export function FrameThumbnailCard({
  thumbnailUri,
  aspectRatio,
  showDownloadedBadge,
  canEditThumbnail,
  updatingThumbnail,
  onEditThumbnail,
  contentFit = 'cover',
}: Props) {
  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={canEditThumbnail ? onEditThumbnail : undefined}
        disabled={!canEditThumbnail || updatingThumbnail}
        style={[styles.card, { aspectRatio }]}>
        {thumbnailUri ? (
          <ExpoImage
            source={{ uri: thumbnailUri }}
            style={styles.image}
            contentFit={contentFit}
          />
        ) : (
          <View style={styles.placeholder}>
            <Icon name="image" size={48} color={ThemeA.muted} />
          </View>
        )}
        {showDownloadedBadge && (
          <View style={styles.downloadedBadge} accessibilityLabel="다운로드됨">
            <Icon name="check" size={14} color="#fff" />
          </View>
        )}
        {canEditThumbnail && (
          <View style={styles.thumbEditBadge}>
            {updatingThumbnail ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Icon name="image" size={13} color="#fff" />
                <Text style={styles.thumbEditText}>썸네일 변경</Text>
              </>
            )}
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { padding: Spacing.five },
  card: {
    width: '100%',
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  placeholder: {
    width: '100%',
    height: '100%',
    backgroundColor: ThemeA.bg2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEditBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  thumbEditText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  downloadedBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ThemeA.accent,
  },
});
