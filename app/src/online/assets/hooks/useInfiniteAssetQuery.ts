// Sticker-rail infinite-scroll glue. Sibling of useInfiniteFrameQuery
// — identical structure (queryKey resets, ref-stable callbacks, dedup
// by id) but typed for AssetItem / AssetPage so explore and mypage can
// page through /assets, /assets/search, /assets/tags, /users/me/assets
// the same way the frame surfaces page through their counterparts.
//
// The duplication of the body is intentional for now — generifying
// across Frame and AssetItem is doable (both expose `id: string` and
// the page shapes match) but invasive; the hook is small enough that
// a near-copy keeps this change reviewable. A follow-up can hoist the
// shared logic into a usePagedInfiniteQuery<T> if/when a third domain
// shows up.
//
// Callback identity rule (mirror)
// ------------------------------
// `loadMore` / `refresh` MUST keep stable identities across renders
// even while the loading-state flags toggle. The in-flight gates use
// refs, while the matching React state is preserved purely for UI
// (spinners).

import { useCallback, useEffect, useRef, useState } from 'react';

import { subscribeDelete } from '@/lib/deleteBus';
import { subscribeLike } from '@/lib/likeBus';

import type { AssetItem, AssetPage } from '../api';

const TAG = '[phosom:assets]';

export type AssetQueryFetcher = (params: {
  page: number;
  size: number;
}) => Promise<AssetPage>;

type Args = {
  /** Stable identifier for the current query. List/state resets when
     this value changes — e.g. `default`, `search:hello`, `tag:동물`. */
  queryKey: string;
  /** Page fetcher. Read through a ref, so the identity may change
     between renders without retriggering an effect. */
  fetcher: AssetQueryFetcher;
  pageSize?: number;
  enabled?: boolean;
};

export type InfiniteAssetQueryState = {
  items: AssetItem[];
  hasMore: boolean;
  initialLoading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: Error | null;
  loadMore: () => void;
  refresh: () => void;
  /** Apply an in-memory transformation to the current list. Used for
      optimistic edits (like-toggle patch, optimistic delete) so a
      surface doesn't need to refetch just to flip a flag. */
  mutate: (updater: (prev: AssetItem[]) => AssetItem[]) => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function useInfiniteAssetQuery({
  queryKey,
  fetcher,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
}: Args): InfiniteAssetQueryState {
  const [items, setItems] = useState<AssetItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetcherRef = useRef<AssetQueryFetcher>(fetcher);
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
          const seen = new Set(prev.map((a) => a.id));
          const merged = prev.slice();
          for (const a of res.items) if (!seen.has(a.id)) merged.push(a);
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

  const mutate = useCallback((updater: (prev: AssetItem[]) => AssetItem[]) => {
    setItems(updater);
  }, []);

  // 다른 화면(상세 등)에서 발생한 좋아요 토글을 인메모리로 반영. listing이
  // 이 id를 들고 있지 않으면 no-op. listing 정체가 asset일 때만 반응.
  useEffect(() => {
    return subscribeLike((e) => {
      if (e.kind !== 'asset') return;
      setItems((prev) => {
        let changed = false;
        const next = prev.map((a) => {
          if (a.id === e.id && a.likedByMe !== e.liked) {
            changed = true;
            return { ...a, likedByMe: e.liked };
          }
          return a;
        });
        return changed ? next : prev;
      });
    });
  }, []);

  // 다른 화면에서 삭제한 asset을 인메모리에서 제거. id가 없으면 no-op.
  useEffect(() => {
    return subscribeDelete((e) => {
      if (e.kind !== 'asset') return;
      setItems((prev) => {
        const next = prev.filter((a) => a.id !== e.id);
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
