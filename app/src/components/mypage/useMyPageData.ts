// 마이페이지의 로컬 도메인(local preset frames) + 외부 그리드 hook의
// focus refresh 라우팅을 한 곳에 모은 훅. 사진(photos)은 useMyPhotos가
// 자체 책임을 가지므로 이 hook은 더 이상 photos를 다루지 않는다.
//
// Callback identity rule
// ----------------------
// 외부에서 받는 refresh 콜백들(myFramesRefresh 등)은 매 렌더마다 새
// 함수일 수 있다. 그것을 useFocusEffect의 deps에 직접 두면 effect가
// 재발동되어 페치가 두 번 도는 일이 생기므로, ref로 미러링해 effect
// dep은 enabled flip에만 반응하게 한다.

import { File } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';

import { presetThumbnailCachePath } from '@/lib/paths';
import { reconcileIndex } from '@/lib/presetIndex';

export type LocalFrame = { presetId: string; name: string; thumbnailUri?: string };

function thumbnailUriFor(presetId: string): string | undefined {
  const path = presetThumbnailCachePath(presetId);
  return new File(path).exists ? path : undefined;
}

export type MyPageDataState = {
  localFrames: LocalFrame[];
  /** Re-read local preset_index, refresh localFrames, return the new list
      (caller can look up the freshly-imported preset by id). */
  reloadLocalFrames: () => Promise<LocalFrame[]>;
  /** Optimistic-update hook for the route's local-preset delete path. */
  setLocalFrames: Dispatch<SetStateAction<LocalFrame[]>>;
};

type Args = {
  /** True when the server-side grids should be refreshed on focus
      (i.e. user is signed in AND online). Local-only data (preset
      frames) is reloaded regardless so the screen stays usable offline. */
  enabled: boolean;
  /** `useInfiniteFrameQuery(mine:*).refresh`. Mirrored through a ref so
      the effect dep list ignores its identity churn. */
  myFramesRefresh: () => void;
  /** `useInfiniteFrameQuery(liked:*).refresh`. */
  likedFramesRefresh: () => void;
  /** `useInfiniteAssetQuery(mine-assets:*).refresh`. */
  myAssetsRefresh: () => void;
  /** `useMyPhotos.refresh`. SQLite를 source of truth로 가지지만 다른
      디바이스 백업 catchup을 위해 focus 시 호출한다. */
  myPhotosRefresh: () => void;
};

export function useMyPageData({
  enabled,
  myFramesRefresh,
  likedFramesRefresh,
  myAssetsRefresh,
  myPhotosRefresh,
}: Args): MyPageDataState {
  const [localFrames, setLocalFrames] = useState<LocalFrame[]>([]);

  const reloadLocalFrames = useCallback(async () => {
    const entries = await reconcileIndex();
    const next = entries.map((e) => ({
      presetId: e.presetId,
      name: e.name,
      thumbnailUri: thumbnailUriFor(e.presetId),
    }));
    setLocalFrames(next);
    return next;
  }, []);

  const refreshFramesRef = useRef(myFramesRefresh);
  const refreshLikesRef = useRef(likedFramesRefresh);
  const refreshAssetsRef = useRef(myAssetsRefresh);
  const refreshPhotosRef = useRef(myPhotosRefresh);
  useEffect(() => {
    refreshFramesRef.current = myFramesRefresh;
    refreshLikesRef.current = likedFramesRefresh;
    refreshAssetsRef.current = myAssetsRefresh;
    refreshPhotosRef.current = myPhotosRefresh;
  });

  useFocusEffect(
    useCallback(() => {
      reloadLocalFrames();
      // 외부 hook이 들고 있는 server-side lists를 focus 시점에 한 번 더
      // 동기화한다. 각 hook이 자체 in-flight 가드를 가지므로 중복
      // 호출은 안전.
      refreshPhotosRef.current();
      if (enabled) {
        refreshFramesRef.current();
        refreshLikesRef.current();
        refreshAssetsRef.current();
      }
    }, [reloadLocalFrames, enabled]),
  );

  return {
    localFrames,
    reloadLocalFrames,
    setLocalFrames,
  };
}
