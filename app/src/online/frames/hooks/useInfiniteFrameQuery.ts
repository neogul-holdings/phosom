// Frame 도메인의 무한 스크롤 hook. 페이징 + entityBus 동기화 로직은
// generic usePagedInfiniteQuery에 위임하고 이 파일은 도메인별 logTag/
// syncKind를 묶어 호출처가 변경되지 않게 하는 얇은 wrapper만 둔다.
//
// 새 호출처를 만들 때는 wrapper 대신 usePagedInfiniteQuery를 직접
// 카려도 동작이 같다 — `logTag: '[phosom:frames]'`, `syncKind: 'frame'`
// 만 카리면 된다.
//
// 사용처: 홈 피드(인기), 마이페이지(mine / liked), 탐색 탭(default /
// search / tag-filter — queryKey 변경으로 grid를 remount 없이 reset).

import {
  usePagedInfiniteQuery,
  type InfinitePagedQueryState,
  type PagedFetcher,
} from '@/lib/hooks/usePagedInfiniteQuery';

import type { Frame } from '../types';

const TAG = '[phosom:frames]';

export type FrameQueryFetcher = PagedFetcher<Frame>;

export type InfiniteFrameQueryState = InfinitePagedQueryState<Frame>;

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

export function useInfiniteFrameQuery(args: Args): InfiniteFrameQueryState {
  return usePagedInfiniteQuery<Frame>({
    ...args,
    logTag: TAG,
    syncKind: 'frame',
  });
}
