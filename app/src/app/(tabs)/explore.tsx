import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FrameSummary } from '@/api/mockApi';
import {
  listAssets,
  listAssetsByTag,
  listFrames,
  listFramesByTag,
  probeOnline,
  searchAssets,
  searchFrames,
  toFrameSummary,
  useInfiniteAssetQuery,
  useInfiniteFrameQuery,
  useOnlineStatus,
  type AssetItem,
  type AssetQueryFetcher,
  type FrameQueryFetcher,
  type FrameSort,
} from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreCategoryChips } from '@/components/explore/ExploreCategoryChips';
import { ExploreGridCard } from '@/components/explore/ExploreGridCard';
import { ExploreSearchBar } from '@/components/explore/ExploreSearchBar';
import { ExploreSortDropdown } from '@/components/explore/ExploreSortDropdown';
import {
  useExploreFilters,
  type ExploreMode,
  type MainTab,
} from '@/components/explore/hooks/useExploreFilters';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { openAssetDetail } from '@/lib/navigation/openAssetDetail';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

const TAG = '[phosom:explore]';

// "Within how much of a viewport from the bottom" before we ask the
// hook for the next page. Mirrors the previous FlatList's
// onEndReachedThreshold={0.6}. loadMore itself is ref-guarded inside
// the two infinite-query hooks, so calling it on every scroll tick is
// safe — it no-ops unless a fetch is actually warranted.
const END_REACH_THRESHOLD_VIEWPORTS = 0.6;

/**
 * Cache key — main tab + sort go in too so toggling 프레임 ↔ 스티커 or
 * 인기순 ↔ 최신순 forces a full reset of the active infinite-scroll
 * state. useInfiniteFrameQuery / useInfiniteAssetQuery reset when their
 * queryKey changes.
 */
function modeKey(main: MainTab, mode: ExploreMode, sort: FrameSort): string {
  const prefix = `${main}:`;
  switch (mode.kind) {
    case 'search':
      return mode.tag
        ? `${prefix}search:${mode.keyword}:${mode.tag}:${sort}`
        : `${prefix}search:${mode.keyword}:${sort}`;
    case 'tag':
      return `${prefix}tag:${mode.name}:${sort}`;
    case 'default':
      return `${prefix}default:${sort}`;
  }
}

function buildFrameFetcher(mode: ExploreMode, sort: FrameSort): FrameQueryFetcher {
  switch (mode.kind) {
    case 'search':
      return ({ page, size }) =>
        searchFrames({
          keyword: mode.keyword,
          tag: mode.tag ?? undefined,
          page,
          size,
          sort,
        });
    case 'tag':
      return ({ page, size }) => listFramesByTag({ name: mode.name, page, size, sort });
    case 'default':
      return ({ page, size }) => listFrames({ page, size, sort });
  }
}

function buildAssetFetcher(mode: ExploreMode, sort: FrameSort): AssetQueryFetcher {
  // The asset endpoints' sort syntax mirrors frames' but the asset API
  // wrappers don't take a typed `sort` arg yet — pass the corresponding
  // Spring string directly. id,desc tiebreaker is appended to keep
  // pagination stable when many rows tie on the primary key.
  const sortParam = sort === 'popular' ? 'likeCount,desc' : 'createdAt,desc';
  switch (mode.kind) {
    case 'search':
      return ({ page, size }) =>
        searchAssets({
          keyword: mode.keyword,
          tag: mode.tag ?? undefined,
          page,
          size,
        });
    case 'tag':
      return ({ page, size }) => listAssetsByTag({ name: mode.name, page, size });
    case 'default':
      return ({ page, size }) => listAssets({ page, size, sort: sortParam });
  }
}

function openFrame(frame: { presetId?: string }, likedByMe?: boolean | null) {
  if (!frame.presetId) return;
  openFrameDetail({ presetId: frame.presetId, likedByMe });
}

function openAsset(asset: AssetItem) {
  openAssetDetail({ assetId: asset.id, likedByMe: asset.likedByMe });
}

// Bridge AssetItem → FrameSummary so the sticker grid can reuse
// ExploreGridCard verbatim. The sticker grid renders in `square` mode
// (uniform 1:1 slots), so `tall` is intentionally omitted — every tile
// is the same height. `tone` is only consumed by the placeholder
// fallback (we always pass a thumbnail) so a fixed value is fine.
function toAssetSummary(a: AssetItem): FrameSummary {
  return {
    id: a.id,
    presetId: a.id,
    title: a.title || '스티커',
    author: a.creator.nickname,
    layout: '스티커',
    tone: 'peach',
    likes: 0,
    tags: [],
    thumbnail: { uri: a.imageUrl },
  };
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const online = useOnlineStatus();
  const {
    mainTab,
    handleMainTabChange,
    keyword,
    setKeyword,
    tag,
    setTag,
    sortMode,
    handleSortChange,
    mode,
    isFiltered,
  } = useExploreFilters();

  const [picks, setPicks] = useState<FrameSummary[]>([]);

  const queryKey = useMemo(
    () => modeKey(mainTab, mode, sortMode),
    [mainTab, mode, sortMode],
  );
  const frameFetcher = useMemo(
    () => buildFrameFetcher(mode, sortMode),
    [mode, sortMode],
  );
  const assetFetcher = useMemo(
    () => buildAssetFetcher(mode, sortMode),
    [mode, sortMode],
  );

  // Two independent infinite-query hooks. Only the active one fetches
  // — the inactive one is gated by `enabled: false` and holds its
  // previous list (cheap memory) so flipping back is instant.
  const frameGrid = useInfiniteFrameQuery({
    queryKey,
    fetcher: frameFetcher,
    pageSize: 20,
    enabled: online && mainTab === 'frames',
  });
  const assetGrid = useInfiniteAssetQuery({
    queryKey,
    fetcher: assetFetcher,
    pageSize: 20,
    enabled: online && mainTab === 'assets',
  });
  const activeGrid = mainTab === 'frames' ? frameGrid : assetGrid;

  // Editor picks (small curated horizontal strip) is frames-only and
  // hidden in any filtered view. Same fetch as before.
  useFocusEffect(
    useCallback(() => {
      if (!online || mainTab !== 'frames') {
        setPicks([]);
        return;
      }
      let cancelled = false;
      listFrames({ size: 10, sort: 'popular' })
        .then((p) => {
          if (!cancelled) setPicks(p.items.map(toFrameSummary));
        })
        .catch((err) => console.warn('explore: picks failed', err));
      return () => {
        cancelled = true;
      };
    }, [online, mainTab]),
  );

  // Both modes pack into 2 columns. Frames use balanced masonry over
  // variable-height cards; stickers reuse the same card in `square`
  // mode (uniform 1:1 slots) so a simple round-robin is enough.
  const frameColumns = useMemo(() => {
    const summaries = frameGrid.items.map(toFrameSummary);
    const left: FrameSummary[] = [];
    const right: FrameSummary[] = [];
    let leftHeight = 0;
    let rightHeight = 0;
    for (const f of summaries) {
      const h = f.tall ? 280 : 170;
      if (leftHeight <= rightHeight) {
        left.push(f);
        leftHeight += h;
      } else {
        right.push(f);
        rightHeight += h;
      }
    }
    return [left, right];
  }, [frameGrid.items]);

  const frameLikedById = useMemo(() => {
    const m = new Map<string, boolean | null>();
    for (const f of frameGrid.items) m.set(f.id, f.likedByMe);
    return m;
  }, [frameGrid.items]);

  const assetSummaries = useMemo(
    () => assetGrid.items.map(toAssetSummary),
    [assetGrid.items],
  );

  const assetById = useMemo(() => {
    const m = new Map<string, AssetItem>();
    for (const a of assetGrid.items) m.set(a.id, a);
    return m;
  }, [assetGrid.items]);

  const assetColumns = useMemo(() => {
    const left: FrameSummary[] = [];
    const right: FrameSummary[] = [];
    assetSummaries.forEach((s, i) => {
      (i % 2 === 0 ? left : right).push(s);
    });
    return [left, right];
  }, [assetSummaries]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const remaining =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (remaining < layoutMeasurement.height * END_REACH_THRESHOLD_VIEWPORTS) {
        activeGrid.loadMore();
      }
    },
    [activeGrid.loadMore],
  );

  if (!online) {
    return <ExploreOfflinePlaceholder insetsTop={insets.top} />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 4,
        paddingBottom: Spacing.eight + 40,
      }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={64}
      refreshControl={
        <RefreshControl
          refreshing={activeGrid.refreshing}
          onRefresh={activeGrid.refresh}
        />
      }
      keyboardShouldPersistTaps="handled">
      <View
        style={{
          paddingHorizontal: Spacing.five,
          paddingTop: Spacing.four,
          paddingBottom: Spacing.four,
        }}>
        <Text style={styles.title}>탐색</Text>
      </View>

      <View style={styles.mainTabsRow}>
        <MainTabButton
          label="프레임"
          icon="layers"
          active={mainTab === 'frames'}
          onPress={() => handleMainTabChange('frames')}
        />
        <MainTabButton
          label="스티커"
          icon="sticker"
          active={mainTab === 'assets'}
          onPress={() => handleMainTabChange('assets')}
        />
      </View>

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <ExploreSearchBar
            value={keyword}
            onChange={setKeyword}
            placeholder={
              mainTab === 'frames'
                ? '프레임 이름이나 제작자 검색...'
                : '스티커 이름이나 제작자 검색...'
            }
          />
        </View>
        <ExploreSortDropdown value={sortMode} onChange={handleSortChange} />
      </View>

      <View style={{ paddingBottom: Spacing.four }}>
        <ExploreCategoryChips selected={tag} onSelect={setTag} mode={mainTab} />
      </View>

      {mainTab === 'frames' && !isFiltered && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginBottom: 8,
            }}>
            <Icon name="sparkle" size={14} color={ThemeA.peachDeep} />
            <Text style={styles.sectionCaption}>이번 주 에디터 픽</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingRight: Spacing.five }}>
            {picks.map((p, i) => (
              <EditorPickCard key={p.id} frame={p} index={i} onPress={() => openFrame(p)} />
            ))}
          </ScrollView>
        </View>
      )}

      {activeGrid.initialLoading ? (
        <View style={{ paddingTop: 40, alignItems: 'center' }}>
          <ActivityIndicator color={ThemeA.muted} />
        </View>
      ) : activeGrid.items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {isFiltered
              ? '검색 결과가 없어요'
              : mainTab === 'frames'
              ? '아직 표시할 프레임이 없어요'
              : '아직 표시할 스티커가 없어요'}
          </Text>
        </View>
      ) : mainTab === 'frames' ? (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {frameColumns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((f) => (
                <ExploreGridCard
                  key={f.id}
                  frame={f}
                  onPress={() =>
                    openFrame(
                      f,
                      f.presetId ? frameLikedById.get(f.presetId) ?? null : null,
                    )
                  }
                />
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {assetColumns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((s) => {
                const raw = assetById.get(s.id);
                if (!raw) return null;
                return (
                  <ExploreGridCard
                    key={s.id}
                    frame={s}
                    onPress={() => openAsset(raw)}
                    square
                  />
                );
              })}
            </View>
          ))}
        </View>
      )}

      {activeGrid.loadingMore && (
        <View style={{ paddingVertical: Spacing.five }}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      )}
    </ScrollView>
  );
}

function MainTabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: 'layers' | 'sticker';
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.mainTabButton, active && styles.mainTabButtonActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}>
      <Icon name={icon} size={16} color={active ? ThemeA.ink : ThemeA.muted} />
      <Text style={[styles.mainTabLabel, active && styles.mainTabLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ExploreOfflinePlaceholder({ insetsTop }: { insetsTop: number }) {
  const [busy, setBusy] = useState(false);
  const onRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await probeOnline();
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[placeholderStyles.root, { paddingTop: insetsTop + 4 }]}>
      <View style={placeholderStyles.content}>
        <Icon name="search" size={28} color={ThemeA.muted} />
        <Text style={placeholderStyles.title}>오프라인이에요</Text>
        <Text style={placeholderStyles.body}>
          탐색은 다른 사람의 프레임과 스티커를 모아 보여주는 곳이라{'\n'}
          연결되어야 콘텐츠를 가져올 수 있어요.
        </Text>
        <Pressable style={placeholderStyles.retry} onPress={onRetry} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={ThemeA.ink} />
          ) : (
            <Text style={placeholderStyles.retryText}>다시 시도</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const placeholderStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 10, paddingHorizontal: Spacing.six },
  title: { fontSize: 18, fontWeight: '700', color: ThemeA.ink, marginTop: 8 },
  body: { fontSize: 13, color: ThemeA.ink2, textAlign: 'center', lineHeight: 19 },
  retry: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  retryText: { fontSize: 13, color: ThemeA.ink, fontWeight: '700' },
});

const styles = StyleSheet.create({
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: ThemeA.ink,
    letterSpacing: -0.5,
  },
  mainTabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.three,
  },
  mainTabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  mainTabButtonActive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.accent,
  },
  mainTabLabel: { fontSize: 13, fontWeight: '700', color: ThemeA.muted },
  mainTabLabelActive: { color: ThemeA.ink },
  searchRow: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionCaption: { fontSize: 13, color: ThemeA.ink2 },
  empty: {
    paddingTop: 40,
    paddingHorizontal: Spacing.five,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: ThemeA.muted },
});
