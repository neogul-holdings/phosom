// 홈 큐레이션 화면의 두 fetch를 묶어 관리하는 훅.
//
//   trendingFrames — listFrames({ size: 10, sort: 'likeCount,desc' })
//   newFrames      — listFrames({ size: 10, sort: 'createdAt,desc' })
//
// 두 fetch는 병렬로 발사하고 통합 loading state를 노출. (인기 스티커
// 섹션은 1.1.2 디자인 라운드에서 제거됐다 — 후속 작업에서 자체
// 카탈로그 화면이 생기면 그쪽으로 옮긴다.)
//
// `enabled=false`면 (로그아웃/오프라인 등) 모든 state를 비우고 fetch를
// 스킵한다. `refresh`는 RefreshControl이 호출하며 두 query를 다시
// 발사한다. 정렬 키 자체에 backend index 미보장 문제가 있어 popular는
// 사실상 createdAt fallback으로 동작하지만, 그건 server-side 한계라
// 이 hook은 요청한 sort를 그대로 보낸다.

import { useCallback, useEffect, useRef, useState } from 'react';

import { listFrames, withOfflineFallback, type Frame } from '@/online';

const TAG = '[phosom:home]';
const PAGE_SIZE = 10;

export type HomeFeedState = {
  trendingFrames: Frame[];
  newFrames: Frame[];
  loading: boolean;
  refreshing: boolean;
  /** 한 번의 RefreshControl pull → 두 query를 다시 발사한다. */
  refresh: () => void;
};

export function useHomeFeed({ enabled }: { enabled: boolean }): HomeFeedState {
  const [trendingFrames, setTrendingFrames] = useState<Frame[]>([]);
  const [newFrames, setNewFrames] = useState<Frame[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // 마지막으로 발사한 batch 식별자. async 응답이 도착할 때 이 값과
  // 다르면(다음 enabled flip / refresh로 batch가 바뀐 경우) 결과를
  // 버린다 — stale-response 가드.
  const batchRef = useRef(0);

  const fetchAll = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const myBatch = ++batchRef.current;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      console.log(`${TAG} fetchAll mode=${mode} batch=${myBatch}`);
      try {
        const [trending, fresh] = await Promise.all([
          withOfflineFallback(
            () => listFrames({ size: PAGE_SIZE, sort: 'likeCount,desc' }),
            null,
          ),
          withOfflineFallback(
            () => listFrames({ size: PAGE_SIZE, sort: 'createdAt,desc' }),
            null,
          ),
        ]);
        if (myBatch !== batchRef.current) {
          console.log(`${TAG} fetchAll stale batch=${myBatch} — dropping result`);
          return;
        }
        const trendingItems = trending?.items ?? [];
        const freshItems = fresh?.items ?? [];
        console.log(
          `${TAG} fetchAll ok trending=${trendingItems.length} new=${freshItems.length}`,
        );
        setTrendingFrames(trendingItems);
        setNewFrames(freshItems);
      } catch (e) {
        if (myBatch === batchRef.current) {
          console.warn(`${TAG} fetchAll failed batch=${myBatch}`, e);
        }
      } finally {
        if (myBatch === batchRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!enabled) {
      // 비활성 → 전체 비우고 다음 enable에서 새로 받는다. 오프라인에서
      // 잠시 본 stale 데이터가 다음 입장에서도 깜빡 보이는 걸 방지.
      batchRef.current += 1;
      console.log(`${TAG} disabled — clearing state`);
      setTrendingFrames([]);
      setNewFrames([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    void fetchAll('initial');
  }, [enabled, fetchAll]);

  const refresh = useCallback(() => {
    if (!enabled) return;
    void fetchAll('refresh');
  }, [enabled, fetchAll]);

  return {
    trendingFrames,
    newFrames,
    loading,
    refreshing,
    refresh,
  };
}
