// 마이페이지 사진 탭 데이터 hook. 외부 표면은 다른 그리드 hook과
// 동일하게 InfinitePagedQueryState<CapturedPhotoRecord>를 반환해서,
// 호출처(mypage.tsx)가 다른 도메인(frames/assets)과 같은 방식으로
// items/refresh/mutate 등을 사용할 수 있게 한다.
//
// 도메인 차이는 hook 내부에 가둔다:
//   - source of truth는 로컬 SQLite (촬영 즉시 저장, 백업하면 server_id
//     추가)
//   - syncRemotePhotos가 catchup으로 server-only 사진(다른 디바이스
//     백업)을 SQLite에 합쳐 넣는다
//   - 첫 batch에서 SQLite의 모든 row를 가져오므로 hasMore=false 영구.
//     사진이 수천 건으로 늘면 LIMIT/OFFSET 페이징 추가 가능(현재는
//     보통 수십~수백 건으로 비용 무시 가능)
//
// 시그니처 일관성 절대 규칙: 다른 그리드 hook을 본 다음 이 hook을 봐도
// 즉시 같은 모양으로 다룰 수 있어야 한다. items/refresh/loadMore/mutate
// 모두 InfinitePagedQueryState<T>와 동일.

import { useCallback, useEffect, useRef, useState } from 'react';

import type { InfinitePagedQueryState } from '@/lib/hooks/usePagedInfiniteQuery';
import { listCapturedPhotos, type CapturedPhotoRecord } from '@/lib/capturedPhotos';
import { syncRemotePhotos } from '@/lib/photoSync';

const TAG = '[phosom:photos]';

type Args = {
  /** True when the user is signed in AND online. Anonymous/offline still
   *  reads SQLite (local-only photos remain visible) but skips the
   *  catchup sync. */
  enabled: boolean;
};

export function useMyPhotos({ enabled }: Args): InfinitePagedQueryState<CapturedPhotoRecord> {
  const [items, setItems] = useState<CapturedPhotoRecord[]>([]);
  const [initialLoading, setInitialLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const inFlightRef = useRef(false);

  const fetchPhotos = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (inFlightRef.current) {
        // 이미 sync 진행 중이면 로컬 DB만 다시 읽어 가장 최근 상태로 정렬한다.
        try {
          const rows = await listCapturedPhotos();
          setItems(rows);
        } catch (e) {
          console.warn(`${TAG} local read failed`, e);
        }
        return;
      }
      inFlightRef.current = true;
      if (mode === 'initial') setInitialLoading(true);
      else setRefreshing(true);
      try {
        if (enabled) {
          // 백엔드 catchup. 네트워크 실패는 best-effort로 흡수해 로컬
          // 사진은 계속 보이게 한다.
          await syncRemotePhotos().catch((e) =>
            console.warn(`${TAG} sync failed`, e),
          );
        }
        const rows = await listCapturedPhotos();
        setItems(rows);
        setError(null);
      } catch (e: any) {
        console.warn(`${TAG} fetch failed`, e);
        setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        inFlightRef.current = false;
        if (mode === 'initial') setInitialLoading(false);
        else setRefreshing(false);
      }
    },
    [enabled],
  );

  useEffect(() => {
    void fetchPhotos('initial');
  }, [fetchPhotos]);

  const refresh = useCallback(() => {
    void fetchPhotos('refresh');
  }, [fetchPhotos]);

  // SQLite는 한 번에 모든 row를 읽어오므로 추가 페이지 개념이 없다.
  // 시그니처만 유지하기 위해 no-op으로 둔다.
  const loadMore = useCallback(() => {
    /* no-op — SQLite read는 단일 batch */
  }, []);

  const mutate = useCallback(
    (updater: (prev: CapturedPhotoRecord[]) => CapturedPhotoRecord[]) => {
      setItems(updater);
    },
    [],
  );

  return {
    items,
    hasMore: false,
    initialLoading,
    loadingMore: false,
    refreshing,
    error,
    loadMore,
    refresh,
    mutate,
  };
}
