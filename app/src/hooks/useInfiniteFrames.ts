// Infinite-scroll glue for the public frame feed.
//
// The server exposes offset-based pagination today (cursor lands later
// in Track C). This hook bookmarks the next page index, dedupes by id
// across pages so a server-side race never produces duplicates in the
// rendered list, and exposes `loadMore` / `refresh` that screens wire
// to FlatList's onEndReached and RefreshControl respectively.

import { useCallback, useEffect, useRef, useState } from 'react';

import { listFrames, type FrameSort } from '@/api/frames';
import type { Frame } from '@/api/frames';

type Args = {
  sort: FrameSort;
  pageSize?: number;
};

export type InfiniteFramesState = {
  items: Frame[];
  hasMore: boolean;
  initialLoading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  /** Last error from a failed page fetch; cleared on the next attempt. */
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function useInfiniteFrames({ sort, pageSize = DEFAULT_PAGE_SIZE }: Args): InfiniteFramesState {
  const [items, setItems] = useState<Frame[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Track the latest in-flight request so a stale response (e.g. from a
  // previous sort) can't overwrite fresh state.
  const requestId = useRef(0);
  // Mirror page/hasMore in refs so loadMore can read the current value
  // without forcing the callback identity to change every render.
  const pageRef = useRef(0);
  const hasMoreRef = useRef(true);
  pageRef.current = page;
  hasMoreRef.current = hasMore;

  const fetchPage = useCallback(
    async (pageIndex: number, mode: 'initial' | 'append' | 'refresh') => {
      const myReq = ++requestId.current;
      if (mode === 'initial') setInitialLoading(true);
      else if (mode === 'append') setLoadingMore(true);
      else setRefreshing(true);
      try {
        const res = await listFrames({ page: pageIndex, size: pageSize, sort });
        if (myReq !== requestId.current) return;
        setItems((prev) => {
          if (mode !== 'append') return res.items;
          const seen = new Set(prev.map((f) => f.id));
          const merged = prev.slice();
          for (const f of res.items) if (!seen.has(f.id)) merged.push(f);
          return merged;
        });
        setHasMore(res.hasMore);
        setPage(pageIndex);
        setError(null);
      } catch (e: any) {
        if (myReq !== requestId.current) return;
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        if (myReq === requestId.current) {
          if (mode === 'initial') setInitialLoading(false);
          else if (mode === 'append') setLoadingMore(false);
          else setRefreshing(false);
        }
      }
    },
    [sort, pageSize],
  );

  // Reset and reload whenever the sort changes.
  useEffect(() => {
    setItems([]);
    setHasMore(true);
    setPage(0);
    fetchPage(0, 'initial');
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!hasMoreRef.current) return;
    if (loadingMore || initialLoading || refreshing) return;
    fetchPage(pageRef.current + 1, 'append');
  }, [fetchPage, loadingMore, initialLoading, refreshing]);

  const refresh = useCallback(() => {
    if (refreshing) return;
    fetchPage(0, 'refresh');
  }, [fetchPage, refreshing]);

  return {
    items,
    hasMore,
    initialLoading,
    loadingMore,
    refreshing,
    error,
    loadMore,
    refresh,
  };
}
