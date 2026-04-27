import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toFrameDetail, toFrameSummary } from '@/api/adapters';
import { getFeaturedFrame, listFrames } from '@/api/frames';
import { FrameDetail, FrameSummary } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { CategoryChips } from '@/components/home/CategoryChips';
import { FeedCard } from '@/components/home/FeedCard';
import { HomeHero } from '@/components/home/HomeHero';
import { QuickActions } from '@/components/home/QuickActions';
import { Spacing, ThemeA } from '@/constants/theme';
import { bookmarkKey, listBookmarks, toggleBookmark } from '@/lib/bookmarks';

const CATS = ['전체', '인기', '4컷', '폴라로이드', '필름스트립', '2컷', '자유'] as const;

function openFrame(frame: { presetId?: string }) {
  if (!frame.presetId) return;
  router.push({ pathname: '/frame-detail', params: { presetId: frame.presetId } });
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [featured, setFeatured] = useState<FrameDetail | null>(null);
  const [trending, setTrending] = useState<FrameSummary[]>([]);
  const [cat, setCat] = useState<string>('전체');
  const [bookmarkKeys, setBookmarkKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [feature, page] = await Promise.all([
        getFeaturedFrame(),
        listFrames({ size: 20, sort: 'popular' }),
      ]);
      if (cancelled) return;
      setFeatured(feature ? toFrameDetail(feature) : null);
      setTrending(page.items.map(toFrameSummary));
    })().catch((err) => {
      // Don't take the screen down on a transient network blip — the user
      // sees an empty feed and the next focus will retry.
      console.warn('home: failed to load feed', err);
    });
    return () => {
      cancelled = true;
    };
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
      <View style={styles.topBar}>
        <Text style={styles.brand}>Phosom</Text>
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <Pressable style={styles.iconBtn}>
            <Icon name="search" size={20} color={ThemeA.ink} />
          </Pressable>
          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push({ pathname: '/(tabs)/mypage', params: { tab: 'bookmarks' } })}
            accessibilityLabel="책갈피 보기">
            <Icon name="bookmark" size={20} color={ThemeA.ink} />
          </Pressable>
        </View>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
        <Text style={styles.greetingCaption}>오늘의 프레임</Text>
        <Text style={styles.greetingTitle}>따뜻한 봄날,{'\n'}네 컷에 담아볼까요?</Text>
      </View>

      {featured && <HomeHero featured={featured} onPress={() => openFrame(featured)} />}

      <QuickActions />

      <CategoryChips categories={CATS} active={cat} onChange={setCat} />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>지금 인기있는 프레임</Text>
        <Text style={styles.sectionMore}>더보기 →</Text>
      </View>

      <View style={{ paddingHorizontal: Spacing.five, gap: Spacing.four }}>
        {trending.map((f) => (
          <FeedCard
            key={f.id}
            frame={f}
            bookmarked={f.presetId ? bookmarkKeys.has(`id:${f.presetId}`) : false}
            onPress={() => openFrame(f)}
            onToggleBookmark={() => handleToggleBookmark(f)}
          />
        ))}
      </View>
    </ScrollView>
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
  sectionHeader: {
    paddingHorizontal: Spacing.five,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: ThemeA.ink },
  sectionMore: { fontSize: 12, color: ThemeA.ink2 },
});
