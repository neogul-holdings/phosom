import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FrameDetail, FrameSummary } from '@/api/mockApi';
import {
  getFeaturedFrame,
  OfflineBanner,
  toFrameDetail,
  toFrameSummary,
  useInfiniteFrames,
  useOnlineStatus,
} from '@/online';
import { RoundIconButton } from '@/components/RoundIconButton';
import { FeedCard } from '@/components/home/FeedCard';
import { HomeHero } from '@/components/home/HomeHero';
import { QuickActions } from '@/components/home/QuickActions';
import { Spacing, ThemeA } from '@/constants/theme';
import { bookmarkKey, listBookmarks, toggleBookmark } from '@/lib/bookmarks';

// NOTE: Search button + CategoryChips were removed from this screen
// because neither was wired to anything: the search icon had no
// onPress, and the category chips' state never reached the
// useInfiniteFrames query (the API has no tag/category/q params yet).
// Re-enable when the server gains a tag schema and a search endpoint;
// at that point restore the topBar action button, bring back
// `<CategoryChips />` with the categories sourced from the server,
// and thread the active filter into useInfiniteFrames.

function openFrame(frame: { presetId?: string }) {
  if (!frame.presetId) return;
  router.push({ pathname: '/frame-detail', params: { presetId: frame.presetId } });
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [featured, setFeatured] = useState<FrameDetail | null>(null);
  const [bookmarkKeys, setBookmarkKeys] = useState<Set<string>>(new Set());
  const online = useOnlineStatus();
  const trending = useInfiniteFrames({ sort: 'popular', pageSize: 20, enabled: online });

  // The featured frame and bookmarks are tied to focus, but the trending
  // list owns its own lifecycle inside the hook. The featured fetch is
  // the one server call we make directly here, so guard it on `online`
  // and clear stale state when the network drops.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (online) {
        getFeaturedFrame()
          .then((feature) => {
            if (!cancelled) setFeatured(feature ? toFrameDetail(feature) : null);
          })
          .catch((err) => console.warn('home: featured fetch failed', err));
      } else {
        setFeatured(null);
      }
      listBookmarks().then((records) => {
        if (!cancelled) setBookmarkKeys(new Set(records.map(bookmarkKey)));
      });
      return () => {
        cancelled = true;
      };
    }, [online]),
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

  const summaries = useMemo(() => trending.items.map(toFrameSummary), [trending.items]);

  return (
    <FlatList
      data={summaries}
      keyExtractor={(f) => f.id}
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 4,
        paddingBottom: Spacing.eight + 40,
      }}
      showsVerticalScrollIndicator={false}
      onEndReachedThreshold={0.5}
      onEndReached={trending.loadMore}
      refreshControl={
        <RefreshControl refreshing={trending.refreshing} onRefresh={trending.refresh} />
      }
      ListHeaderComponent={
        <>
          <View style={styles.topBar}>
            <Text style={styles.brand}>Phosom</Text>
            <View style={{ flexDirection: 'row', gap: Spacing.two }}>
              <RoundIconButton
                icon="bookmark"
                iconSize={20}
                accessibilityLabel="책갈피 보기"
                onPress={() => router.push({ pathname: '/(tabs)/mypage', params: { tab: 'bookmarks' } })}
              />
            </View>
          </View>

          <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
            <Text style={styles.greetingCaption}>오늘의 프레임</Text>
            <Text style={styles.greetingTitle}>따뜻한 봄날,{'\n'}네 컷에 담아볼까요?</Text>
          </View>

          {!online && <OfflineBanner />}

          {featured && <HomeHero featured={featured} onPress={() => openFrame(featured)} />}

          <QuickActions />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>지금 인기있는 프레임</Text>
          </View>
        </>
      }
      ItemSeparatorComponent={() => <View style={{ height: Spacing.four }} />}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: Spacing.five }}>
          <FeedCard
            frame={item}
            bookmarked={item.presetId ? bookmarkKeys.has(`id:${item.presetId}`) : false}
            onPress={() => openFrame(item)}
            onToggleBookmark={() => handleToggleBookmark(item)}
          />
        </View>
      )}
      ListFooterComponent={
        trending.loadingMore ? (
          <View style={{ paddingVertical: Spacing.five }}>
            <ActivityIndicator color={ThemeA.accent} />
          </View>
        ) : null
      }
    />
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
});
