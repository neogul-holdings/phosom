import { useFocusEffect } from 'expo-router';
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
  listFrames,
  listFramesByTag,
  probeOnline,
  searchFrames,
  toFrameSummary,
  useInfiniteFrameQuery,
  useOnlineStatus,
  type FrameQueryFetcher,
} from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreCategoryChips } from '@/components/explore/ExploreCategoryChips';
import { ExploreGridCard } from '@/components/explore/ExploreGridCard';
import { ExploreSearchBar } from '@/components/explore/ExploreSearchBar';
import {
  ExploreSortDropdown,
  type ExploreSortMode,
} from '@/components/explore/ExploreSortDropdown';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

const TAG = '[phosom:explore]';

// Debounce window for keyword input → server hit. Long enough that
// "burger" doesn't fire 6 requests; short enough to feel responsive.
const SEARCH_DEBOUNCE_MS = 350;

// "Within how much of a viewport from the bottom" before we ask the
// hook for the next page. Mirrors the previous FlatList's
// onEndReachedThreshold={0.6}. loadMore itself is ref-guarded inside
// useInfiniteFrameQuery, so calling it on every scroll tick is safe —
// it no-ops unless a fetch is actually warranted.
const END_REACH_THRESHOLD_VIEWPORTS = 0.6;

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
 * Cache key — sort goes in too so toggling 인기순 ↔ 최신순 forces a
 * full reset of the infinite-scroll state (not appended to the prior
 * page). useInfiniteFrameQuery resets when this key changes.
 */
function modeKey(mode: ExploreMode, sort: ExploreSortMode): string {
  switch (mode.kind) {
    case 'search':
      return mode.tag
        ? `search:${mode.keyword}:${mode.tag}:${sort}`
        : `search:${mode.keyword}:${sort}`;
    case 'tag':
      return `tag:${mode.name}:${sort}`;
    case 'default':
      return `default:${sort}`;
  }
}

function buildFetcher(mode: ExploreMode, sort: ExploreSortMode): FrameQueryFetcher {
  // The hook's coarse FrameSort enum maps `popular`→likeCount,desc and
  // `latest`→createdAt,desc, both with id,desc tie-breaker (api.ts).
  const sortKey = sort === 'popular' ? 'popular' : 'newest';
  switch (mode.kind) {
    case 'search':
      return ({ page, size }) =>
        searchFrames({ keyword: mode.keyword, tag: mode.tag ?? undefined, page, size, sort: sortKey });
    case 'tag':
      return ({ page, size }) =>
        listFramesByTag({ name: mode.name, page, size, sort: sortKey });
    case 'default':
      return ({ page, size }) => listFrames({ page, size, sort: sortKey });
  }
}

function openFrame(frame: { presetId?: string }, likedByMe?: boolean | null) {
  if (!frame.presetId) return;
  openFrameDetail({ presetId: frame.presetId, likedByMe });
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [picks, setPicks] = useState<FrameSummary[]>([]);
  const online = useOnlineStatus();

  // Raw keyword from the input vs the debounced value that drives the
  // network — keeps the text field responsive while throttling fetches.
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<ExploreSortMode>('popular');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [keyword]);

  const mode = useMemo(() => deriveMode(debouncedKeyword, tag), [debouncedKeyword, tag]);
  const queryKey = useMemo(() => modeKey(mode, sortMode), [mode, sortMode]);
  const fetcher = useMemo(() => buildFetcher(mode, sortMode), [mode, sortMode]);

  const handleSortChange = useCallback((next: ExploreSortMode) => {
    setSortMode((prev) => {
      if (prev === next) return prev;
      console.log(`${TAG} sort change ${prev} → ${next}`);
      return next;
    });
  }, []);

  const grid = useInfiniteFrameQuery({
    queryKey,
    fetcher,
    pageSize: 20,
    enabled: online,
  });

  // Editor picks are a small curated set for the default mode only.
  // In search/tag modes we hide them since they'd compete with the
  // (possibly differently-sorted) result grid for attention.
  useFocusEffect(
    useCallback(() => {
      if (!online) {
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
    }, [online]),
  );

  // Distribute incoming items into two masonry columns, keeping `tall`
  // items in their natural position. Recomputed only when the underlying
  // list changes.
  const columns = useMemo(() => {
    const summaries = grid.items.map(toFrameSummary);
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
  }, [grid.items]);

  // id → likedByMe lookup so the grid's `summary` items (which drop the
  // raw Frame fields) can still pass the listing's like state into
  // openFrame. Picks come from a separate listFrames() call without
  // user context so we don't seed those — they always start outlined
  // and reconcile on first toggle, which is fine for the small curated
  // strip.
  const likedById = useMemo(() => {
    const m = new Map<string, boolean | null>();
    for (const f of grid.items) m.set(f.id, f.likedByMe);
    return m;
  }, [grid.items]);

  const isFiltered = mode.kind !== 'default';

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const remaining =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (remaining < layoutMeasurement.height * END_REACH_THRESHOLD_VIEWPORTS) {
        grid.loadMore();
      }
    },
    [grid.loadMore],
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
        <RefreshControl refreshing={grid.refreshing} onRefresh={grid.refresh} />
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

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <ExploreSearchBar value={keyword} onChange={setKeyword} />
        </View>
        <ExploreSortDropdown value={sortMode} onChange={handleSortChange} />
      </View>

      <View style={{ paddingBottom: Spacing.four }}>
        <ExploreCategoryChips selected={tag} onSelect={setTag} />
      </View>

      {!isFiltered && (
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

      {grid.initialLoading ? (
        <View style={{ paddingTop: 40, alignItems: 'center' }}>
          <ActivityIndicator color={ThemeA.muted} />
        </View>
      ) : grid.items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {isFiltered ? '검색 결과가 없어요' : '아직 표시할 프레임이 없어요'}
          </Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {columns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((f) => (
                <ExploreGridCard
                  key={f.id}
                  frame={f}
                  onPress={() =>
                    openFrame(
                      f,
                      f.presetId ? likedById.get(f.presetId) ?? null : null,
                    )
                  }
                />
              ))}
            </View>
          ))}
        </View>
      )}

      {grid.loadingMore && (
        <View style={{ paddingVertical: Spacing.five }}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      )}
    </ScrollView>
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
          탐색은 다른 사람의 프레임을 모아 보여주는 곳이라{'\n'}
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
