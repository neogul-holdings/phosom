// 홈 큐레이션 화면의 3개 fetch를 묶어 관리하는 훅.
//
//   trendingFrames — listFrames({ size: 10, sort: 'likeCount,desc' })
//   newFrames      — listFrames({ size: 10, sort: 'createdAt,desc' })
//   popularAssets  — listAssets({ size: 10, sort: 'likeCount,desc' })
//
// 세 fetch는 병렬로 발사하고 각각 독립된 loading state를 노출해, 한
// 섹션의 응답을 다른 섹션이 기다리지 않게 한다(웹 HomeView가 useQuery
// 3개를 별도로 두는 것과 동일 의도).
//
// `enabled=false`면 (로그아웃/오프라인 등) 모든 state를 비우고 fetch를
// 스킵한다. `refresh`는 RefreshControl이 호출하며 세 query를 다시
// 발사한다. 정렬 키 자체에 backend index 미보장 문제가 있어 popular는
// 사실상 createdAt fallback으로 동작하지만, 그건 server-side 한계라
// 이 hook은 요청한 sort를 그대로 보낸다.

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  listAssets,
  listFrames,
  withOfflineFallback,
  type AssetItem,
  type Frame,
} from '@/online';

const TAG = '[phosom:home]';
const PAGE_SIZE = 10;

export type HomeFeedState = {
  trendingFrames: Frame[];
  newFrames: Frame[];
  popularAssets: AssetItem[];
  loading: boolean;
  refreshing: boolean;
  /** 한 번의 RefreshControl pull → 세 query를 다시 발사한다. */
  refresh: () => void;
};

export function useHomeFeed({ enabled }: { enabled: boolean }): HomeFeedState {
  const [trendingFrames, setTrendingFrames] = useState<Frame[]>([]);
  const [newFrames, setNewFrames] = useState<Frame[]>([]);
  const [popularAssets, setPopularAssets] = useState<AssetItem[]>([]);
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
        const [trending, fresh, assets] = await Promise.all([
          withOfflineFallback(
            () => listFrames({ size: PAGE_SIZE, sort: 'likeCount,desc' }),
            null,
          ),
          withOfflineFallback(
            () => listFrames({ size: PAGE_SIZE, sort: 'createdAt,desc' }),
            null,
          ),
          withOfflineFallback(
            () => listAssets({ size: PAGE_SIZE, sort: 'likeCount,desc' }),
            null,
          ),
        ]);
        if (myBatch !== batchRef.current) {
          console.log(`${TAG} fetchAll stale batch=${myBatch} — dropping result`);
          return;
        }
        const trendingItems = trending?.items ?? [];
        const freshItems = fresh?.items ?? [];
        const assetItems = assets?.items ?? [];
        console.log(
          `${TAG} fetchAll ok trending=${trendingItems.length} new=${freshItems.length} assets=${assetItems.length}`,
        );
        setTrendingFrames(trendingItems);
        setNewFrames(freshItems);
        setPopularAssets(assetItems);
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
      setPopularAssets([]);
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
    popularAssets,
    loading,
    refreshing,
    refresh,
  };
}
