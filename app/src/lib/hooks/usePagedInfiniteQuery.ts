// 도메인-무관 페이지드 무한 스크롤 hook + entityBus 인메모리 동기화.
//
// 배경
// ----
// useInfiniteFrameQuery / useInfiniteAssetQuery가 거의 1:1 카피로
// 분리돼 있었다(코드 주석에도 "intentional duplication" 명시). 두
// hook 모두:
//   - queryKey 기반 reset & 초기 로드
//   - append / refresh / initial 모드별 in-flight 가드(refs)
//   - id 기반 dedup으로 페이지 간 중복 제거
//   - mutate(updater)로 옵티미스틱 패치 노출
//   - entityBus 구독으로 좋아요/삭제 cross-screen 동기화
// 를 동일하게 한다. 차이는 (1) 도메인 타입(Frame vs AssetItem), (2)
// 로그 prefix, (3) syncKind뿐이라 generic으로 합칠 가치가 충분하다.
//
// Callback identity rule (mirror)
// -------------------------------
// `loadMore` / `refresh`는 transient state(`loadingMore` /
// `refreshing` / `initialLoading`) 토글마다 재식별되면 안 된다.
// 일부 호출처가 `useFocusEffect` 등의 deps로 이 콜백을 카리는데,
// 매번 재식별되면 focus effect가 재발동되고 → fetch가 다시 도는
// 무한 루프가 생긴다. in-flight 게이트는 ref로 두고, UI 표시용
// state(spinner)는 별도로 관리한다.

import { useCallback, useEffect, useRef, useState } from 'react';

import { entityBus, type EntityKind } from '@/lib/entityBus';

/** Listing 카드의 최소 요건. id로 dedup·delete·like 매칭을 한다.
   likedByMe는 entityBus의 like 이벤트가 카리는 필드라 옵셔널 노출
   타입에 포함시킨다 — 도메인별 실 타입(Frame, AssetItem)이 더 풍부한
   필드를 가져도 상관없다. */
export type ListItem = { id: string; likedByMe?: boolean | null };

export type PagedFetcher<T> = (params: {
  page: number;
  size: number;
}) => Promise<{ items: T[]; page: number; size: number; hasMore: boolean }>;

type Args<T> = {
  /** Stable identifier for the current query. List/state resets when
     this value changes — e.g. `default`, `search:hello`, `tag:여행`. */
  queryKey: string;
  /** Page fetcher. Read through a ref, so the identity may change
     between renders without retriggering an effect. */
  fetcher: PagedFetcher<T>;
  pageSize?: number;
  enabled?: boolean;
  /** Logcat prefix per domain. e.g. `[phosom:frames]` / `[phosom:assets]`. */
  logTag: string;
  /** entityBus 이벤트 매칭. 이 kind와 다른 entity의 이벤트는 무시. */
  syncKind: EntityKind;
};

export type InfinitePagedQueryState<T> = {
  items: T[];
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
  mutate: (updater: (prev: T[]) => T[]) => void;
};

const DEFAULT_PAGE_SIZE = 20;

export function usePagedInfiniteQuery<T extends ListItem>({
  queryKey,
  fetcher,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
  logTag,
  syncKind,
}: Args<T>): InfinitePagedQueryState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Reads the latest fetcher without forcing the loadMore/refresh
  // callbacks to re-identify on every parent render.
  const fetcherRef = useRef<PagedFetcher<T>>(fetcher);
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
          `${logTag} query[${queryKey}] page=${pageIndex} count=${res.items.length} hasMore=${res.hasMore}`,
        );
        setItems((prev) => {
          if (mode !== 'append') return res.items;
          const seen = new Set(prev.map((it) => it.id));
          const merged = prev.slice();
          for (const it of res.items) if (!seen.has(it.id)) merged.push(it);
          return merged;
        });
        setHasMore(res.hasMore);
        setPage(pageIndex);
        setError(null);
      } catch (e: any) {
        if (myReq !== requestId.current) return;
        console.warn(`${logTag} query[${queryKey}] failed page=${pageIndex}`, e);
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        // spinner 상태는 자기 mode 기준으로 항상 reset한다. cancelled된
        // 페치도(myReq !== requestId.current) finally에서 자기 spinner는
        // 꺼야 한다. 그렇지 않으면 동시에 초기 mount + focus refresh가
        // 호출됐을 때 첫 페치가 cancelled되며 setInitialLoading(false)를
        // 건너뛰어 spinner가 영구히 남는 회귀가 생긴다.
        // setItems / setError 같은 데이터 갱신은 try/catch 블록에 cancel
        // 가드가 있어 cancelled 페치가 결과를 덮어쓰지 않는다.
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
    },
    [pageSize, queryKey, logTag],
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

  const mutate = useCallback((updater: (prev: T[]) => T[]) => {
    setItems(updater);
  }, []);

  // 다른 화면(상세 등)에서 발생한 좋아요·삭제를 인메모리로 반영.
  // listing이 이 id를 들고 있지 않으면 no-op.
  useEffect(() => {
    return entityBus.subscribe((e) => {
      if (e.entity !== syncKind) return;
      if (e.type === 'like') {
        setItems((prev) => {
          let changed = false;
          const next = prev.map((it) => {
            if (it.id === e.id && it.likedByMe !== e.liked) {
              changed = true;
              return { ...it, likedByMe: e.liked };
            }
            return it;
          });
          return changed ? next : prev;
        });
      } else if (e.type === 'delete') {
        setItems((prev) => {
          const next = prev.filter((it) => it.id !== e.id);
          return next.length === prev.length ? prev : next;
        });
      }
    });
  }, [syncKind]);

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
