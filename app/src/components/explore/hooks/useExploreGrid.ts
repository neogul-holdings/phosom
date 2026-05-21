// 탐색 화면의 두 무한 그리드(프레임/스티커)를 한 곳에 모은 훅.
// useExploreFilters가 결정한 mode/sortMode/mainTab을 받아 queryKey와
// fetcher를 빌드하고, 두 useInfiniteQuery를 동시에 마운트하되 `enabled`
// 게이팅으로 활성 그리드 하나만 실제로 페치하게 한다.
//
// 비활성 그리드도 메모리에 list를 유지(가벼움)하므로 탭 토글 시 새 페치
// 없이 즉시 이전 결과를 보여줄 수 있다.
//
// 컬럼 분배·중간 모델 변환 책임은 가지지 않는다 — 그건 MediaGrid
// (layout='masonry-2' / 'roundRobin-2')와 각 그리드 컴포넌트(Frame/
// AssetItem 직접 매핑)가 한다.

import { useCallback, useMemo } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  listAssets,
  listAssetsByTag,
  listFrames,
  listFramesByTag,
  searchAssets,
  searchFrames,
  useInfiniteAssetQuery,
  useInfiniteFrameQuery,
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
    onScroll,
  };
}
