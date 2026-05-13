import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  listBanners,
  OfflineBanner,
  useOnlineStatus,
  type Banner,
  type Frame,
} from '@/online';
import { BrandMark } from '@/components/BrandMark';
import { RoundIconButton } from '@/components/RoundIconButton';
import { AssetMiniCard, AssetMiniCardSkeleton } from '@/components/home/AssetMiniCard';
import { BannerCarousel } from '@/components/home/BannerCarousel';
import { HomeGreeting } from '@/components/home/HomeGreeting';
import { HomeSection } from '@/components/home/HomeSection';
import { MascotCard } from '@/components/home/MascotCard';
import { MiniFrameCard, MiniFrameCardSkeleton } from '@/components/home/MiniFrameCard';
import { useHomeFeed } from '@/components/home/hooks/useHomeFeed';
import { useHomeLikedFrames } from '@/components/home/hooks/useHomeLikedFrames';
import { Spacing, ThemeA } from '@/constants/theme';

const TAG = '[phosom:home]';

// Search button + CategoryChips were removed in an earlier pass because
// neither was wired to anything. Re-enable when the server gains a tag
// schema and a search endpoint that the home screen wants to drive.

function buildDetailParams(frame: { id: string; likedByMe: boolean | null }): Record<string, string> {
  // Seed the detail page with the listing's likedByMe so the header
  // heart renders in the correct fill on entry — the detail endpoint
  // doesn't carry the flag.
  const params: Record<string, string> = { presetId: frame.id };
  if (frame.likedByMe === true || frame.likedByMe === false) {
    params.liked = frame.likedByMe ? '1' : '0';
  }
  return params;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [banners, setBanners] = useState<Banner[]>([]);
  const online = useOnlineStatus();

  const feed = useHomeFeed({ enabled: online });
  const likes = useHomeLikedFrames();

  // Hydrate likedSet whenever any of the three lists arrive. Re-syncs on
  // refresh too because the source arrays change identity.
  useEffect(() => {
    likes.syncFromList(feed.trendingFrames);
  }, [feed.trendingFrames, likes]);
  useEffect(() => {
    likes.syncFromList(feed.newFrames);
  }, [feed.newFrames, likes]);

  // Banners refresh on focus so a freshly-published banner shows up
  // without a cold restart.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (online) {
        console.log(`${TAG} focus — fetching banners`);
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

  const openFrame = useCallback((frame: { id: string; likedByMe: boolean | null }) => {
    console.log(`${TAG} open frame id=${frame.id}`);
    router.push({ pathname: '/frame-detail', params: buildDetailParams(frame) });
  }, []);

  const openAsset = useCallback((id: string) => {
    // Asset detail route doesn't exist in the app yet — the explore tab
    // is the closest discovery surface today, so route there until a
    // dedicated /asset-detail/[id] screen lands.
    console.log(`${TAG} open asset id=${id} — routing to explore`);
    router.push({ pathname: '/(tabs)/explore' });
  }, []);

  const startEditor = useCallback(() => {
    console.log(`${TAG} mascot tap → editor`);
    router.push('/editor');
  }, []);

  const goExplore = useCallback(() => router.push('/(tabs)/explore'), []);

  const renderTrendingSkeletons = () =>
    Array.from({ length: 5 }).map((_, i) => <MiniFrameCardSkeleton key={`t-skel-${i}`} />);
  const renderNewSkeletons = () =>
    Array.from({ length: 5 }).map((_, i) => <MiniFrameCardSkeleton key={`n-skel-${i}`} />);
  const renderAssetSkeletons = () =>
    Array.from({ length: 5 }).map((_, i) => <AssetMiniCardSkeleton key={`a-skel-${i}`} />);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 4,
        paddingBottom: Spacing.eight + 40,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} />
      }>
      {/* Top bar */}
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

      {/* Greeting */}
      <View style={styles.greetingWrap}>
        <HomeGreeting />
        <Text style={styles.greetingTitle}>따뜻한 봄날,{'\n'}네 컷에 담아볼까요?</Text>
      </View>

      {!online && <OfflineBanner />}

      {/* Banner carousel */}
      <BannerCarousel banners={banners} />

      {/* Trending frames */}
      <View style={styles.sectionGap}>
        <HomeSection title="요즘 뜨는 프레임 🔥" onMore={goExplore}>
          {feed.loading && feed.trendingFrames.length === 0
            ? renderTrendingSkeletons()
            : feed.trendingFrames.map((f: Frame) => (
                <MiniFrameCard
                  key={`trending-${f.id}`}
                  thumbnailUri={f.thumbnailUrl}
                  title={f.name}
                  author={f.owner.name || null}
                  liked={likes.likedSet.has(f.id)}
                  onPress={() => openFrame({ id: f.id, likedByMe: likes.likedSet.has(f.id) })}
                  onToggleLike={() => likes.toggle({ id: f.id, serverId: f.serverId })}
                />
              ))}
        </HomeSection>
      </View>

      {/* Mascot quick-action */}
      <View style={styles.sectionGap}>
        <MascotCard onPress={startEditor} />
      </View>

      {/* New frames */}
      <View style={styles.sectionGap}>
        <HomeSection title="방금 올라온 신작 ✨" onMore={goExplore}>
          {feed.loading && feed.newFrames.length === 0
            ? renderNewSkeletons()
            : feed.newFrames.map((f: Frame) => (
                <MiniFrameCard
                  key={`new-${f.id}`}
                  thumbnailUri={f.thumbnailUrl}
                  title={f.name}
                  author={f.owner.name || null}
                  liked={likes.likedSet.has(f.id)}
                  onPress={() => openFrame({ id: f.id, likedByMe: likes.likedSet.has(f.id) })}
                  onToggleLike={() => likes.toggle({ id: f.id, serverId: f.serverId })}
                />
              ))}
        </HomeSection>
      </View>

      {/* Popular stickers */}
      <View style={styles.sectionGap}>
        <HomeSection title="인기 급상승 스티커 ❤️" onMore={goExplore}>
          {feed.loading && feed.popularAssets.length === 0
            ? renderAssetSkeletons()
            : feed.popularAssets.map((a) => (
                <AssetMiniCard
                  key={`asset-${a.id}`}
                  imageUrl={a.imageUrl}
                  title={a.title}
                  onPress={() => openAsset(a.id)}
                />
              ))}
        </HomeSection>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>© 2026 PHOSOM. All rights reserved.</Text>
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
  greetingWrap: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.five,
  },
  greetingTitle: {
    fontSize: 22,
    color: ThemeA.ink,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 29,
  },
  sectionGap: {
    paddingTop: Spacing.six,
  },
  footer: {
    paddingTop: Spacing.eight,
    paddingBottom: Spacing.four,
    alignItems: 'center',
    opacity: 0.3,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '700',
    color: ThemeA.ink,
  },
});
