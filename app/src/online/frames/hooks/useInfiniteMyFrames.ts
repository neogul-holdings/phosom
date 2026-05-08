// Variant of useInfiniteFrames for the authenticated /mine endpoint.
//
// Mirrors the offset-pagination, dedup, and stale-response handling of
// the public-feed hook but pulls listMyFrames instead. Splitting the
// hooks keeps the public-vs-owned auth contract explicit and lets each
// caller hold its own list independently (e.g. mypage merges server
// uploads with local-only frames after the hook hands back its slice).

import { useCallback, useEffect, useRef, useState } from 'react';

import { listMyFrames, type Frame } from '../api';

type Args = {
  enabled: boolean;
  pageSize?: number;
};

export type InfiniteMyFramesState = {
  items: Frame[];
  hasMore: boolean;
  initialLoading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
  /** Drop a frame from the in-memory list (for optimistic delete). */
  remove: (id: string) => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function useInfiniteMyFrames({ enabled, pageSize = DEFAULT_PAGE_SIZE }: Args): InfiniteMyFramesState {
  const [items, setItems] = useState<Frame[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const requestId = useRef(0);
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
        const res = await listMyFrames({ page: pageIndex, size: pageSize });
        if (myReq !== requestId.current) return;
        console.log(
          `[phosom:frames] my-frames loaded page=${pageIndex} count=${res.items.length} hasMore=${res.hasMore}`,
        );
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
        console.warn(`[phosom:frames] my-frames load failed page=${pageIndex}`, e);
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        if (myReq === requestId.current) {
          if (mode === 'initial') setInitialLoading(false);
          else if (mode === 'append') setLoadingMore(false);
          else setRefreshing(false);
        }
      }
    },
    [pageSize],
  );

  // Reload from scratch when authentication toggles. When `enabled` flips
  // off we drop the existing list so a stale list isn't shown after a
  // sign-out.
  useEffect(() => {
    if (!enabled) {
      requestId.current += 1;
      setItems([]);
      setPage(0);
      setHasMore(true);
      setError(null);
      return;
    }
    fetchPage(0, 'initial');
  }, [enabled, fetchPage]);

  const loadMore = useCallback(() => {
    if (!enabled || !hasMoreRef.current) return;
    if (loadingMore || initialLoading || refreshing) return;
    fetchPage(pageRef.current + 1, 'append');
  }, [enabled, fetchPage, loadingMore, initialLoading, refreshing]);

  const refresh = useCallback(() => {
    if (!enabled || refreshing) return;
    fetchPage(0, 'refresh');
  }, [enabled, fetchPage, refreshing]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((f) => f.id !== id));
  }, []);

  return {
    items,
    hasMore,
    initialLoading,
    loadingMore,
    refreshing,
    error,
    loadMore,
    refresh,
    remove,
  };
}
