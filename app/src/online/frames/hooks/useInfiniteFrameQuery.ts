// Generic infinite-scroll glue for any frame listing endpoint.
//
// Callers pass a `fetcher` (any `(page, size) => FramePage`) plus a
// string `queryKey` that identifies the query. Whenever the key
// changes the list resets and refetches; the fetcher itself is read
// via a ref so its identity doesn't need to be stabilized at the call
// site. Items are dedup'd by id across pages so a server-side race
// never produces duplicates in the rendered list.
//
// Callback identity rule
// ----------------------
// `loadMore` / `refresh` MUST keep stable identities across renders
// even while `loadingMore` / `refreshing` / `initialLoading` toggle.
// The callbacks are used as `useFocusEffect` callback deps in screens;
// if they re-identify on every transient state change, the focus
// effect re-runs and re-fires fetch — which itself toggles the state
// again, producing an infinite loop. So the in-flight gate uses refs,
// while the matching React state is preserved purely for UI (spinners).
//
// Used by the home feed (popular sort), mypage (mine, likes), and the
// explore tab (default / search / tag-filter modes — re-keys the grid
// without remounting it). For optimistic edits (like-toggle patch,
// optimistic delete) callers use `mutate(prev => ...)` to flip an
// item in place instead of forcing a refetch.

import { useCallback, useEffect, useRef, useState } from 'react';

import { subscribeDelete } from '@/lib/deleteBus';
import { subscribeLike } from '@/lib/likeBus';

import type { Frame, FramePage } from '../types';

const TAG = '[phosom:frames]';

export type FrameQueryFetcher = (params: {
  page: number;
  size: number;
}) => Promise<FramePage>;

type Args = {
  /** Stable identifier for the current query. List/state resets when
     this value changes — e.g. `default`, `search:hello`, `tag:여행`. */
  queryKey: string;
  /** Page fetcher. Read through a ref, so the identity may change
     between renders without retriggering an effect. */
  fetcher: FrameQueryFetcher;
  pageSize?: number;
  enabled?: boolean;
};

export type InfiniteFrameQueryState = {
  items: Frame[];
  hasMore: boolean;
  initialLoading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
  /** Apply an in-memory transformation to the current list. Used for
      optimistic edits (like-toggle patch, optimistic delete) so a
      surface doesn't need to refetch just to flip a flag. The updater
      receives the latest items and must return a new array. */
  mutate: (updater: (prev: Frame[]) => Frame[]) => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function useInfiniteFrameQuery({
  queryKey,
  fetcher,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
}: Args): InfiniteFrameQueryState {
  const [items, setItems] = useState<Frame[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Reads the latest fetcher without forcing the loadMore/refresh
  // callbacks to re-identify on every parent render.
  const fetcherRef = useRef<FrameQueryFetcher>(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const requestId = useRef(0);
  const pageRef = useRef(0);
  const hasMoreRef = useRef(true);
  pageRef.current = page;
  hasMoreRef.current = hasMore;

  const initialLoadingRef = useRef(enabled);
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
        const res = await fetcherRef.current({ page: pageIndex, size: pageSize });
        if (myReq !== requestId.current) return;
        console.log(
          `${TAG} query[${queryKey}] page=${pageIndex} count=${res.items.length} hasMore=${res.hasMore}`,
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
        console.warn(`${TAG} query[${queryKey}] failed page=${pageIndex}`, e);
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
    [pageSize, queryKey],
  );

  // Reset + initial load whenever the query key flips. Disabled state
  // also empties the list so a stale set from a previous mode doesn't
  // linger.
  useEffect(() => {
    if (!enabled) {
      requestId.current += 1;
      setItems([]);
      setPage(0);
      setHasMore(true);
      setInitialLoading(false);
      setError(null);
      return;
    }
    setItems([]);
    setHasMore(true);
    setPage(0);
    fetchPage(0, 'initial');
  }, [enabled, queryKey, fetchPage]);

  const loadMore = useCallback(() => {
    if (!enabled || !hasMoreRef.current) return;
    if (loadingMoreRef.current || initialLoadingRef.current || refreshingRef.current) return;
    fetchPage(pageRef.current + 1, 'append');
  }, [enabled, fetchPage]);

  const refresh = useCallback(() => {
    if (!enabled || refreshingRef.current) return;
    fetchPage(0, 'refresh');
  }, [enabled, fetchPage]);

  const mutate = useCallback((updater: (prev: Frame[]) => Frame[]) => {
    setItems(updater);
  }, []);

  // 다른 화면(상세 등)에서 발생한 좋아요 토글을 인메모리로 반영. listing이
  // 이 id를 들고 있지 않으면 no-op. listing 정체가 frame일 때만 반응.
  useEffect(() => {
    return subscribeLike((e) => {
      if (e.kind !== 'frame') return;
      setItems((prev) => {
        let changed = false;
        const next = prev.map((f) => {
          if (f.id === e.id && f.likedByMe !== e.liked) {
            changed = true;
            return { ...f, likedByMe: e.liked };
          }
          return f;
        });
        return changed ? next : prev;
      });
    });
  }, []);

  // 다른 화면에서 삭제한 frame을 인메모리에서 제거. id가 없으면 no-op.
  useEffect(() => {
    return subscribeDelete((e) => {
      if (e.kind !== 'frame') return;
      setItems((prev) => {
        const next = prev.filter((f) => f.id !== e.id);
        return next.length === prev.length ? prev : next;
      });
    });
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
    mutate,
  };
}
