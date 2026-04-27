import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FrameDetail } from '@/api/mockApi';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

export function HomeHero({ featured, onPress }: { featured: FrameDetail; onPress: () => void }) {
  return (
    <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.six }}>
      <Pressable onPress={onPress}>
        <View style={styles.hero}>
          {featured.thumbnail ? (
            <ExpoImage source={featured.thumbnail} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : (
            <PhotoPlaceholder w="100%" h="100%" tone={featured.tone} radius={Radii.xxl} label="today-featured" />
          )}
          <LinearGradient
            colors={['transparent', 'rgba(43,36,24,0.5)']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0.5, y: 0.4 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
          />
          <View style={styles.caption}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>✿ TODAY</Text>
            </View>
            <Text style={styles.title}>{featured.title}</Text>
            <Text style={styles.sub}>
              {featured.author ? `${featured.author} · ` : ''}{featured.layout}
            </Text>
          </View>
          <View style={styles.dots}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[styles.dot, { width: i === 0 ? 18 : 6, opacity: i === 0 ? 1 : 0.5 }]}
              />
            ))}
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 220,
    borderRadius: Radii.xxl,
    overflow: 'hidden',
    backgroundColor: ThemeA.peach,
    shadowColor: ThemeA.peachDeep,
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  caption: { position: 'absolute', left: 20, bottom: 20, right: 20 },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    marginBottom: 10,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: ThemeA.peachDeep },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  dots: { position: 'absolute', right: 16, top: 16, flexDirection: 'row', gap: 6 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
});
