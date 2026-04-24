import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FrameDetail, FrameSummary, MockAPI } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { bookmarkKey, listBookmarks, toggleBookmark } from '@/lib/bookmarks';

function openFrame(frame: { presetId?: string }) {
  if (!frame.presetId) return;
  router.push({ pathname: '/frame-detail', params: { presetId: frame.presetId } });
}

const CATS = ['전체', '인기', '4컷', '폴라로이드', '필름스트립', '2컷', '자유'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [featured, setFeatured] = useState<FrameDetail | null>(null);
  const [trending, setTrending] = useState<FrameSummary[]>([]);
  const [cat, setCat] = useState('전체');
  const [bookmarkKeys, setBookmarkKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    MockAPI.getFeatured().then(setFeatured);
    MockAPI.getTrending().then(setTrending);
  }, []);

  useFocusEffect(
    useCallback(() => {
      listBookmarks().then((records) => {
        setBookmarkKeys(new Set(records.map(bookmarkKey)));
      });
    }, []),
  );

  const handleToggleBookmark = useCallback(async (frame: FrameSummary) => {
    if (!frame.presetId) return;
    const key = `id:${frame.presetId}`;
    setBookmarkKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    await toggleBookmark({ presetId: frame.presetId });
  }, []);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
      showsVerticalScrollIndicator={false}>
      {/* top bar */}
      <View style={styles.topBar}>
        <Text style={styles.brand}>Phosom</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <Pressable style={styles.iconBtn}>
            <Icon name="search" size={20} color={ThemeA.ink} />
          </Pressable>
          <Pressable style={styles.iconBtn}>
            <Icon name="bookmark" size={20} color={ThemeA.ink} />
          </Pressable>
        </View>
      </View>

      {/* greeting */}
      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Text style={styles.greetingCaption}>오늘의 프레임</Text>
        <Text style={styles.greetingTitle}>따뜻한 봄날,{'\n'}네 컷에 담아볼까요?</Text>
      </View>

      {/* hero */}
      {featured && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.six }}>
          <Pressable onPress={() => openFrame(featured)}>
            <View style={styles.hero}>
              {featured.thumbnail ? (
                <ExpoImage
                  source={featured.thumbnail}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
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
              <View style={styles.heroCaption}>
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>✿ TODAY</Text>
                </View>
                <Text style={styles.heroTitle}>{featured.title}</Text>
                <Text style={styles.heroSub}>{featured.layout} · 봄 · 따뜻한</Text>
              </View>
              <View style={styles.dots}>
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.dot,
                      { width: i === 0 ? 18 : 6, opacity: i === 0 ? 1 : 0.5 },
                    ]}
                  />
                ))}
              </View>
            </View>
          </Pressable>
        </View>
      )}

      {/* quick actions */}
      <View style={styles.quickRow}>
        <Pressable
          style={[styles.quickBtn, { backgroundColor: ThemeA.cream }]}
          onPress={() => router.push('/market')}>
          <Icon name="store" size={20} color={ThemeA.ink} />
          <Text style={[styles.quickLabel, { color: ThemeA.ink }]}>마켓</Text>
        </Pressable>
        <Pressable
          style={[styles.quickBtn, { backgroundColor: ThemeA.ink }]}
          onPress={() => router.push('/(tabs)/create')}>
          <Icon name="plus" size={20} color="#fff" />
          <Text style={[styles.quickLabel, { color: '#fff' }]}>새 프레임</Text>
        </Pressable>
      </View>

      {/* category chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ paddingHorizontal: Spacing.five, marginBottom: Spacing.five }}
        contentContainerStyle={{ gap: Spacing.two, paddingRight: Spacing.five }}>
        {CATS.map((c) => {
          const active = c === cat;
          return (
            <Pressable
              key={c}
              onPress={() => setCat(c)}
              style={[
                styles.chip,
                active ? styles.chipActive : styles.chipIdle,
              ]}>
              <Text style={[styles.chipText, { color: active ? ThemeA.bg : ThemeA.ink }]}>
                {c}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* trending header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>지금 인기있는 프레임</Text>
        <Text style={styles.sectionMore}>더보기 →</Text>
      </View>

      {/* feed cards */}
      <View style={{ paddingHorizontal: Spacing.five, gap: Spacing.four }}>
        {trending.map((f) => {
          const bookmarked = f.presetId ? bookmarkKeys.has(`id:${f.presetId}`) : false;
          return (
            <FeedCard
              key={f.id}
              frame={f}
              bookmarked={bookmarked}
              onToggleBookmark={() => handleToggleBookmark(f)}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

function FeedCard({
  frame,
  bookmarked,
  onToggleBookmark,
}: {
  frame: FrameSummary;
  bookmarked: boolean;
  onToggleBookmark: () => void;
}) {
  return (
    <Pressable style={styles.card} onPress={() => openFrame(frame)}>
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
            onToggleBookmark();
          }}
          hitSlop={8}
          accessibilityLabel={bookmarked ? '책갈피 해제' : '책갈피 추가'}>
          <Icon
            name={bookmarked ? 'bookmark-fill' : 'bookmark'}
            size={18}
            color={bookmarked ? ThemeA.accent : ThemeA.ink}
          />
        </Pressable>
      </View>
      <View style={{ padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.cardTitle}>{frame.title}</Text>
          <Text style={styles.cardMeta}>♡ {frame.likes.toLocaleString()}</Text>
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
  topBar: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { fontSize: 28, color: ThemeA.ink, fontWeight: '500', letterSpacing: -0.5 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingCaption: { fontSize: 13, color: ThemeA.ink2, marginBottom: 4 },
  greetingTitle: {
    fontSize: 22,
    color: ThemeA.ink,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 29,
  },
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
  heroCaption: { position: 'absolute', left: 20, bottom: 20, right: 20 },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    marginBottom: 10,
  },
  heroBadgeText: { fontSize: 11, fontWeight: '700', color: ThemeA.peachDeep },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  dots: { position: 'absolute', right: 16, top: 16, flexDirection: 'row', gap: 6 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  quickRow: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.six,
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: Spacing.four,
    paddingHorizontal: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  quickLabel: { fontSize: 14, fontWeight: '700' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipActive: { backgroundColor: ThemeA.ink },
  chipIdle: { backgroundColor: ThemeA.card, borderWidth: 1, borderColor: ThemeA.line },
  chipText: { fontSize: 13, fontWeight: '500' },
  sectionHeader: {
    paddingHorizontal: Spacing.five,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: ThemeA.ink },
  sectionMore: { fontSize: 12, color: ThemeA.ink2 },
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
  cardTitle: { fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  cardMeta: { fontSize: 12, color: ThemeA.ink2 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: ThemeA.bg2 },
  tagText: { fontSize: 11, color: ThemeA.ink2 },
});
