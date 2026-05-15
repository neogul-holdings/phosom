import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { openAssetDetail } from '@/lib/navigation/openAssetDetail';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

const TAG = '[phosom:explore]';

// Debounce window for keyword input → server hit. Long enough that
// "burger" doesn't fire 6 requests; short enough to feel responsive.
const SEARCH_DEBOUNCE_MS = 350;

// "Within how much of a viewport from the bottom" before we ask the
// hook for the next page. Mirrors the previous FlatList's
// onEndReachedThreshold={0.6}. loadMore itself is ref-guarded inside
// the two infinite-query hooks, so calling it on every scroll tick is
// safe — it no-ops unless a fetch is actually warranted.
const END_REACH_THRESHOLD_VIEWPORTS = 0.6;

type MainTab = 'frames' | 'assets';

function isMainTab(value: unknown): value is MainTab {
  return value === 'frames' || value === 'assets';
}

type ExploreMode =
  | { kind: 'default' }
  | { kind: 'tag'; name: string }
  | { kind: 'search'; keyword: string; tag: string | null };

function deriveMode(keyword: string, tag: string | null): ExploreMode {
  const k = keyword.trim();
  if (k) return { kind: 'search', keyword: k, tag };
  if (tag) return { kind: 'tag', name: tag };
  return { kind: 'default' };
}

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

// Stickers carry no width/height metadata, so the masonry can't infer a
// portrait-vs-square slot from the image itself. Derive a stable bit
// from the id instead — the same sticker always lands in the same
// shape, which keeps the grid layout deterministic across re-renders.
function hashIsTall(id: string): boolean {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) % 2 === 0;
}

// Bridge AssetItem → FrameSummary so the sticker grid can reuse
// ExploreGridCard verbatim. `tone` is only consumed by the placeholder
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
    tall: hashIsTall(a.id),
    thumbnail: { uri: a.imageUrl },
  };
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const online = useOnlineStatus();
  const params = useLocalSearchParams<{ tab?: string; filter?: string }>();

  // Main tab: frames(프레임) vs assets(스티커). Routing param 'tab' can
  // deep-link directly to the sticker tab (e.g. from asset-detail's
  // category chip pushing /(tabs)/explore?tab=assets&filter=동물).
  const [mainTab, setMainTab] = useState<MainTab>(
    isMainTab(params.tab) ? params.tab : 'frames',
  );
  // Hydrate filter from route param once on mount — subsequent user
  // taps drive `tag` directly.
  const [picks, setPicks] = useState<FrameSummary[]>([]);

  // Raw keyword from the input vs the debounced value that drives the
  // network — keeps the text field responsive while throttling fetches.
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tag, setTag] = useState<string | null>(
    typeof params.filter === 'string' && params.filter.length > 0 ? params.filter : null,
  );
  const [sortMode, setSortMode] = useState<FrameSort>('popular');

  // React to incoming route params after mount too (e.g. asset-detail
  // pushes /(tabs)/explore?tab=assets&filter=... while explore is
  // already mounted — params change without remount).
  useEffect(() => {
    if (isMainTab(params.tab) && params.tab !== mainTab) {
      console.log(`${TAG} param hint tab=${params.tab} → switching`);
      setMainTab(params.tab);
    }
    if (typeof params.filter === 'string' && params.filter.length > 0 && params.filter !== tag) {
      console.log(`${TAG} param hint filter="${params.filter}" → applying`);
      setTag(params.filter);
    }
    // we explicitly do NOT depend on mainTab/tag so this fires only on param flips
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.tab, params.filter]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [keyword]);

  const mode = useMemo(() => deriveMode(debouncedKeyword, tag), [debouncedKeyword, tag]);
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

  const handleSortChange = useCallback((next: FrameSort) => {
    setSortMode((prev) => {
      if (prev === next) return prev;
      console.log(`${TAG} sort change ${prev} → ${next}`);
      return next;
    });
  }, []);

  const handleMainTabChange = useCallback(
    (next: MainTab) => {
      if (next === mainTab) return;
      console.log(`${TAG} main tab ${mainTab} → ${next}`);
      // Tag categories differ between frames(6개) and assets(10개), so
      // reset the active filter to "전체" on tab switch — leaving a
      // stale name would no-op the server filter and confuse the user.
      setTag(null);
      setMainTab(next);
    },
    [mainTab],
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

  // Masonry distribution. Frames use 2 columns; stickers reuse the
  // exact same card style but pack into 3 columns — that's the only
  // structural difference between the two modes' grids.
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
    const cols: FrameSummary[][] = [[], [], []];
    const heights = [0, 0, 0];
    for (const s of assetSummaries) {
      const h = s.tall ? 280 : 170;
      let idx = 0;
      for (let i = 1; i < 3; i++) if (heights[i] < heights[idx]) idx = i;
      cols[idx].push(s);
      heights[idx] += h;
    }
    return cols;
  }, [assetSummaries]);

  const isFiltered = mode.kind !== 'default';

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
                  <ExploreGridCard key={s.id} frame={s} onPress={() => openAsset(raw)} />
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
  stickerGrid: {
    paddingHorizontal: Spacing.five,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stickerTile: {
    width: '31%',
    gap: 4,
  },
  stickerImageBox: {
    aspectRatio: 1,
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: ThemeA.line,
    padding: 8,
  },
  stickerTitle: { fontSize: 11, fontWeight: '700', color: ThemeA.ink },
  stickerAuthor: { fontSize: 10, color: ThemeA.muted, fontWeight: '600' },
});
