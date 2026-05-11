// Sibling of useInfiniteMyFrames for the authenticated /me/likes/frames
// endpoint. Same offset-pagination, dedup, and stale-response handling.
// The server filters the list to PUBLIC frames, so a like on a frame
// that later goes PRIVATE silently drops off without a client-side
// reconciliation step.
//
// Callback identity rule
// ----------------------
// `loadMore` / `refresh` keep stable identities so screens that put
// them in `useFocusEffect` deps don't trigger a focus-effect → fetch
// → state-toggle → callback-reidentify → focus-effect-rerun loop.
// In-flight gates ride on refs; the matching React state is preserved
// purely for UI (spinners).

import { useCallback, useEffect, useRef, useState } from 'react';

import { listMyLikedFrames } from '../api';
import type { Frame } from '../types';

type Args = {
  enabled: boolean;
  pageSize?: number;
};

export type InfiniteLikedFramesState = {
  items: Frame[];
  hasMore: boolean;
  initialLoading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
  /** Drop a frame from the in-memory list (for optimistic unlike from
      another surface — e.g. detail screen — without an extra refetch). */
  remove: (id: string) => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function useInfiniteLikedFrames({
  enabled,
  pageSize = DEFAULT_PAGE_SIZE,
}: Args): InfiniteLikedFramesState {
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

  const initialLoadingRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const refreshingRef = useRef(false);

  const fetchPage = useCallback(
    async (pageIndex: number, mode: 'initial' | 'append' | 'refresh') => {
      const myReq = ++requestId.current;
      if (mode === 'initial') {
        initialLoadingRef.current = true;
        setInitialLoading(true);
      } else if (mode === 'append') {
        loadingMoreRef.current = true;
        setLoadingMore(true);
      } else {
        refreshingRef.current = true;
        setRefreshing(true);
      }
      try {
        const res = await listMyLikedFrames({ page: pageIndex, size: pageSize });
        if (myReq !== requestId.current) return;
        console.log(
          `[phosom:frames] liked-frames loaded page=${pageIndex} count=${res.items.length} hasMore=${res.hasMore}`,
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
        console.warn(`[phosom:frames] liked-frames load failed page=${pageIndex}`, e);
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        if (myReq === requestId.current) {
          if (mode === 'initial') {
            initialLoadingRef.current = false;
            setInitialLoading(false);
          } else if (mode === 'append') {
            loadingMoreRef.current = false;
            setLoadingMore(false);
          } else {
            refreshingRef.current = false;
            setRefreshing(false);
          }
        }
      }
    },
    [pageSize],
  );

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
    if (loadingMoreRef.current || initialLoadingRef.current || refreshingRef.current) return;
    fetchPage(pageRef.current + 1, 'append');
  }, [enabled, fetchPage]);

  const refresh = useCallback(() => {
    if (!enabled || refreshingRef.current) return;
    fetchPage(0, 'refresh');
  }, [enabled, fetchPage]);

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
