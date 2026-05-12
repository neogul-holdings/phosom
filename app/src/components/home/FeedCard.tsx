import { Image as ExpoImage } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { ThemeA } from '@/constants/theme';

type Props = {
  frame: FrameSummary;
  liked: boolean;
  onPress: () => void;
  onToggleLike: () => void;
};

export function FeedCard({ frame, liked, onPress, onToggleLike }: Props) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={{ height: 260, position: 'relative' }}>
        {frame.thumbnail ? (
          <ExpoImage
            source={frame.thumbnail}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
          />
        ) : (
          <PhotoPlaceholder w="100%" h="100%" tone={frame.tone} radius={0} label={frame.layout} />
        )}
        <Pressable
          style={styles.saveBtn}
          onPress={(e) => {
            e.stopPropagation();
            onToggleLike();
          }}
          hitSlop={8}
          accessibilityLabel={liked ? '좋아요 해제' : '좋아요'}>
          <Icon
            name={liked ? 'heart-fill' : 'heart'}
            size={18}
            color={liked ? ThemeA.accent : ThemeA.ink}
          />
        </Pressable>
      </View>
      <View style={{ padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.title} numberOfLines={1}>{frame.title}</Text>
            {frame.author ? (
              <Text style={styles.author} numberOfLines={1}>{frame.author}</Text>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {frame.tags.map((t) => (
            <View key={t} style={styles.tag}>
              <Text style={styles.tagText}>#{t}</Text>
            </View>
          ))}
          <View style={styles.tag}>
            <Text style={styles.tagText}>{frame.layout}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ThemeA.card,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  saveBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  author: { fontSize: 12, color: ThemeA.ink2, marginTop: 2 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: ThemeA.bg2 },
  tagText: { fontSize: 11, color: ThemeA.ink2 },
});
