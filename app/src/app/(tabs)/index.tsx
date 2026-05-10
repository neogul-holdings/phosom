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

import { FrameSummary } from '@/api/mockApi';
import {
  listBanners,
  OfflineBanner,
  toFrameSummary,
  useInfiniteFrames,
  useOnlineStatus,
  type Banner,
} from '@/online';
import { RoundIconButton } from '@/components/RoundIconButton';
import { BannerCarousel } from '@/components/home/BannerCarousel';
import { FeedCard } from '@/components/home/FeedCard';
import { QuickActions } from '@/components/home/QuickActions';
import { Spacing, ThemeA } from '@/constants/theme';
import { listBookmarks, toggleBookmark } from '@/lib/bookmarks';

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
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [banners, setBanners] = useState<Banner[]>([]);
  const online = useOnlineStatus();
  const trending = useInfiniteFrames({ sort: 'popular', pageSize: 20, enabled: online });

  // The hero is the highest-priority active banner from
  // /api/v1/banners — operations team curates the list. Refresh on
  // focus so a freshly-published banner shows up without a cold restart.
  // Skip when offline; the bookmark refresh always runs because it's
  // local-only.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      console.log('[phosom:frames] home focus — refreshing bookmarks');
      listBookmarks().then((records) => {
        if (!cancelled) setBookmarkedIds(new Set(records.map((r) => r.presetId)));
      });
      if (online) {
        listBanners()
          .then((res) => {
            if (cancelled) return;
            setBanners(res);
            console.log(
              `[phosom:banner] mount carousel count=${res.length}` +
                (res.length > 0 ? ` ids=${res.map((b) => b.id).join(',')}` : ''),
            );
          })
          .catch((err) => console.warn('[phosom:banner] fetch failed', err));
      }
      return () => {
        cancelled = true;
      };
    }, [online]),
  );


  const handleToggleBookmark = useCallback(async (frame: FrameSummary) => {
    if (!frame.presetId) return;
    const id = frame.presetId;
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    await toggleBookmark(id, 'server');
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
            {/* 포솜 — "포" ink + "솜" accent. 웹과 동일한 split-color 브랜드. */}
            <Text style={styles.brand}>
              <Text style={{ color: ThemeA.ink }}>포</Text>
              <Text style={{ color: ThemeA.accent }}>솜</Text>
            </Text>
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
            {/* 인사말 — "안녕하세요" accent + 나머지 ink. */}
            <Text style={styles.greetingCaption}>
              <Text style={{ color: ThemeA.accent }}>안녕하세요</Text>
              <Text style={{ color: ThemeA.ink }}>, 오늘도 찰칵!</Text>
            </Text>
            <Text style={styles.greetingTitle}>따뜻한 봄날,{'\n'}네 컷에 담아볼까요?</Text>
          </View>

          {!online && <OfflineBanner />}

          <BannerCarousel banners={banners} />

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
            bookmarked={item.presetId ? bookmarkedIds.has(item.presetId) : false}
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
  brand: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  greetingCaption: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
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
