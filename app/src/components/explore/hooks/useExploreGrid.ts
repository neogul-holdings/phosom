// 탐색 화면의 두 무한 그리드(프레임/스티커)와 그 파생 표시값을 한 곳에
// 모은 훅. useExploreFilters가 결정한 mode/sortMode/mainTab을 받아
// queryKey와 fetcher를 빌드하고, 두 useInfiniteQuery를 동시에 마운트하되
// `enabled` 게이팅으로 활성 그리드 하나만 실제로 페치하게 한다.
//
// 비활성 그리드도 메모리에 list를 유지(가벼움)하므로 탭 토글 시 새 페치
// 없이 즉시 이전 결과를 보여줄 수 있다.

import { useCallback, useMemo } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { FrameSummary } from '@/api/mockApi';
import {
  listAssets,
  listAssetsByTag,
  listFrames,
  listFramesByTag,
  searchAssets,
  searchFrames,
  toFrameSummary,
  useInfiniteAssetQuery,
  useInfiniteFrameQuery,
  type AssetItem,
  type AssetQueryFetcher,
  type FrameQueryFetcher,
  type FrameSort,
  type InfiniteAssetQueryState,
  type InfiniteFrameQueryState,
} from '@/online';

import type { ExploreMode, MainTab } from './useExploreFilters';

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

type Args = {
  mainTab: MainTab;
  mode: ExploreMode;
  sortMode: FrameSort;
  online: boolean;
};

export type ExploreGridState = {
  frameGrid: InfiniteFrameQueryState;
  assetGrid: InfiniteAssetQueryState;
  activeGrid: InfiniteFrameQueryState | InfiniteAssetQueryState;
  /** Frames split into balanced masonry columns (variable-height cards). */
  frameColumns: FrameSummary[][];
  /** Assets split into round-robin columns (uniform 1:1 cards). */
  assetColumns: FrameSummary[][];
  /** listing의 likedByMe → openFrameDetail에 전달할 초기 좋아요 상태 매핑. */
  frameLikedById: Map<string, boolean | null>;
  /** Sticker summary → raw AssetItem 역참조 (asset-detail 진입 시 사용). */
  assetById: Map<string, AssetItem>;
  /** ScrollView onScroll 핸들러 — 뷰포트 끝에 가까워지면 loadMore. */
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

export function useExploreGrid({ mainTab, mode, sortMode, online }: Args): ExploreGridState {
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
    [activeGrid],
  );

  return {
    frameGrid,
    assetGrid,
    activeGrid,
    frameColumns,
    assetColumns,
    frameLikedById,
    assetById,
    onScroll,
  };
}
