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

import {
  isSignedIn,
  likeFrame,
  listBanners,
  listFrames,
  OfflineBanner,
  toFrameSummary,
  unlikeFrame,
  useInfiniteFrameQuery,
  useOnlineStatus,
  type Banner,
  type Frame,
} from '@/online';
import { BrandMark } from '@/components/BrandMark';
import { RoundIconButton } from '@/components/RoundIconButton';
import { useToast } from '@/components/toast/ToastProvider';
import { BannerCarousel } from '@/components/home/BannerCarousel';
import { FeedCard } from '@/components/home/FeedCard';
import { HomeGreeting } from '@/components/home/HomeGreeting';
import { QuickActions } from '@/components/home/QuickActions';
import { Spacing, ThemeA } from '@/constants/theme';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';

// NOTE: Search button + CategoryChips were removed from this screen
// because neither was wired to anything: the search icon had no
// onPress, and the category chips' state never reached the trending
// query (the API has no tag/category/q params yet). Re-enable when the
// server gains a tag schema and a search endpoint; at that point
// restore the topBar action button, bring back `<CategoryChips />`
// with the categories sourced from the server, and thread the active
// filter into the listFrames fetcher.

function openFrame(frame: { presetId?: string; likedByMe?: boolean | null }) {
  if (!frame.presetId) return;
  // Seed the detail page with the listing's likedByMe so the header
  // heart renders in the correct fill on entry — the detail endpoint
  // doesn't carry the flag. Listing-derived items always have a
  // boolean here, but `likedByMe` is typed `| null` on the Frame so
  // we only forward when we actually know.
  const params: Record<string, string> = { presetId: frame.presetId };
  if (frame.likedByMe === true || frame.likedByMe === false) {
    params.liked = frame.likedByMe ? '1' : '0';
  }
  router.push({ pathname: '/frame-detail', params });
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [banners, setBanners] = useState<Banner[]>([]);
  const online = useOnlineStatus();
  const trending = useInfiniteFrameQuery({
    queryKey: 'feed:popular',
    fetcher: ({ page, size }) => listFrames({ page, size, sort: 'popular' }),
    pageSize: 20,
    enabled: online,
  });
  const toast = useToast();

  // The hero is the highest-priority active banner from
  // /api/v1/banners — operations team curates the list. Refresh on
  // focus so a freshly-published banner shows up without a cold restart.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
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

  // Optimistic like toggle keyed by Frame.id (= shareId). Server is the
  // source of truth — we flip the in-memory Frame.likedByMe immediately
  // and roll back if the request fails.
  const handleToggleLike = useCallback(
    async (frame: Frame) => {
      if (!online) {
        toast.show({ kind: 'info', message: '오프라인이라 좋아요는 잠시 쉬어가요.' });
        return;
      }
      if (!(await isSignedIn())) {
        promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
        return;
      }
      const wasLiked = frame.likedByMe ?? false;
      const optimisticLiked = !wasLiked;
      const patchLike = (liked: boolean) =>
        trending.mutate((prev) =>
          prev.map((f) => (f.id === frame.id ? { ...f, likedByMe: liked } : f)),
        );
      patchLike(optimisticLiked);
      try {
        if (optimisticLiked) await likeFrame(frame.serverId);
        else await unlikeFrame(frame.serverId);
      } catch (e) {
        console.warn(`[phosom:frames] home like failed serverId=${frame.serverId}`, e);
        patchLike(wasLiked);
        alertActionFailed('좋아요 실패', e);
      }
    },
    [online, toast, trending],
  );

  // Map id → { Frame, FrameSummary }. FeedCard takes a FrameSummary for
  // its display fields but the like toggle needs the underlying Frame
  // (serverId for the API call, likedByMe for the optimistic flip).
  const cards = useMemo(
    () =>
      trending.items.map((f) => ({
        frame: f,
        summary: toFrameSummary(f),
      })),
    [trending.items],
  );

  return (
    <FlatList
      data={cards}
      keyExtractor={(c) => c.frame.id}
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
            <BrandMark size={28} />
            <View style={{ flexDirection: 'row', gap: Spacing.two }}>
              <RoundIconButton
                icon="heart"
                iconSize={20}
                accessibilityLabel="좋아요 한 프레임 보기"
                onPress={() => router.push({ pathname: '/(tabs)/mypage', params: { tab: 'likes' } })}
              />
            </View>
          </View>

          <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
            <HomeGreeting />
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
            frame={item.summary}
            liked={item.frame.likedByMe ?? false}
            onPress={() => openFrame({ presetId: item.summary.presetId, likedByMe: item.frame.likedByMe })}
            onToggleLike={() => handleToggleLike(item.frame)}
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
