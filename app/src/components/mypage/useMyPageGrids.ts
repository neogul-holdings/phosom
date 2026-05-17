// 마이페이지 4탭의 데이터·교차 동기화 로직을 한 곳에 묶은 wrapper hook.
// useExploreGrid가 탐색 화면을 위한 wrapper인 것과 같은 역할 — 화면
// 본체(mypage.tsx)는 hook이 반환한 4개의 InfinitePagedQueryState<T>를
// 같은 모양으로 다루기만 한다.
//
// 책임:
//   - 4개 도메인 query 호출 (mine frames / liked frames / mine assets / mine photos)
//   - 화면 안에서 발생한 좋아요·toggle을 좋아요 탭에 즉시 반영하는 entityBus
//     구독 (unlike → likedFrames에서 카드 제거)
//   - 본인 frame 진입 시 likedByMe 시드 해석 (likedFrames listing 교차 참조)
//
// 책임이 아닌 범위:
//   - 로컬 preset frames (useMyPageData가 담당)
//   - photos 도메인 내부 구현 (useMyPhotos가 SQLite/sync 캡슐화)
//   - 부모 ScrollView의 onScroll·RefreshControl (mypage.tsx가 활성 탭에
//     따라 직접 분기)
//
// 시그니처 일관성 절대 규칙: 모든 노출 state가 InfinitePagedQueryState<T>
// 호환. 호출처에서 mine/liked/assets/photos를 같은 방식으로 사용 가능.

import { useCallback, useEffect, useMemo } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { entityBus } from '@/lib/entityBus';
import {
  listMyAssets,
  listMyFrames,
  listMyLikedFrames,
  useInfiniteAssetQuery,
  useInfiniteFrameQuery,
  type Frame,
  type InfiniteAssetQueryState,
  type InfiniteFrameQueryState,
} from '@/online';

import { useMyPhotos } from '@/components/mypage/useMyPhotos';
import type { MypageTabId } from '@/components/mypage/MypageTabs';
import type { InfinitePagedQueryState } from '@/lib/hooks/usePagedInfiniteQuery';
import type { CapturedPhotoRecord } from '@/lib/capturedPhotos';

const PAGE_SIZE = 20;
// "Within how much of a viewport from the bottom" before we ask the
// active grid for the next page. Mirrors useExploreGrid's threshold so
// 두 화면이 동일한 무한 스크롤 감각으로 동작한다.
const END_REACH_THRESHOLD_VIEWPORTS = 0.6;

export type MyPageGridsActive = InfiniteFrameQueryState | InfiniteAssetQueryState | InfinitePagedQueryState<CapturedPhotoRecord>;

export type MyPageGrids = {
  mine: InfiniteFrameQueryState;
  liked: InfiniteFrameQueryState;
  assets: InfiniteAssetQueryState;
  photos: InfinitePagedQueryState<CapturedPhotoRecord>;
  /**
   * 활성 탭에 해당하는 grid state. mypage.tsx의 ScrollView RefreshControl /
   * onScroll 분기에 사용된다 — explore.tsx의 activeGrid와 같은 역할.
   */
  activeGrid: MyPageGridsActive;
  /** ScrollView onScroll 핸들러 — 뷰포트 끝에 가까워지면 activeGrid.loadMore. */
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * 본인 frame 진입 시 detail로 전달할 likedByMe 시드. /users/me/frames의
   * isLiked가 본인이 만든 frame에 대해 항상 정확히 채워지지 않는 케이스
   * 가 있어, 같은 화면이 들고 있는 likedFrames listing을 교차 참조해
   * seed를 보정한다 (likedFrames는 정확). entityBus가 like 토글마다 두
   * listing의 likedByMe를 동기화하므로 화면 안에서 만든 좋아요·취소도
   * 즉시 반영된다.
   */
  resolveMineLikedSeed: (f: Frame) => boolean | null | undefined;
};

type Args = {
  /** 현재 사용자 식별자(또는 비로그인 시 'none'). queryKey에 임베드되어
   *  계정 전환 시 list가 자동 reset된다. */
  userKey: string;
  /** True when the user is signed in AND online. */
  enabled: boolean;
  /** 현재 활성 탭. activeGrid 결정 + onScroll의 loadMore 라우팅. */
  activeTab: MypageTabId;
};

export function useMyPageGrids({ userKey, enabled, activeTab }: Args): MyPageGrids {
  const mine = useInfiniteFrameQuery({
    queryKey: `mine:${userKey}`,
    fetcher: ({ page, size }) => listMyFrames({ page, size }),
    enabled,
    pageSize: PAGE_SIZE,
  });
  const liked = useInfiniteFrameQuery({
    queryKey: `liked:${userKey}`,
    fetcher: ({ page, size }) => listMyLikedFrames({ page, size }),
    enabled,
    pageSize: PAGE_SIZE,
  });
  const assets = useInfiniteAssetQuery({
    queryKey: `mine-assets:${userKey}`,
    fetcher: ({ page, size }) => listMyAssets({ page, size }),
    enabled,
    pageSize: PAGE_SIZE,
  });
  const photos = useMyPhotos({ enabled });

  // unlike된 frame을 좋아요 탭 listing에서 즉시 제거. usePagedInfiniteQuery
  // 의 generic listener는 likedByMe 플래그만 flip하므로 "좋아요한 frame만"
  // 보여주는 listing에서는 카드 자체를 mutate로 빼야 UI가 일관된다.
  useEffect(() => {
    return entityBus.subscribe((e) => {
      if (e.entity !== 'frame' || e.type !== 'like' || e.liked) return;
      liked.mutate((prev) => prev.filter((f: Frame) => f.id !== e.id));
    });
  }, [liked]);

  const likedFrameIdSet = useMemo(
    () => new Set(liked.items.map((f: Frame) => f.id)),
    [liked.items],
  );
  const resolveMineLikedSeed = useCallback(
    (f: Frame): boolean | null | undefined => {
      if (f.likedByMe === true) return true;
      if (likedFrameIdSet.has(f.id)) return true;
      return f.likedByMe;
    },
    [likedFrameIdSet],
  );

  const activeGrid: MyPageGridsActive =
    activeTab === 'frames' ? mine
      : activeTab === 'stickers' ? assets
      : activeTab === 'photos' ? photos
      : liked;

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const remaining =
        contentSize.height - (contentOffset.y + layoutMeasurement.height);
      if (remaining < layoutMeasurement.height * END_REACH_THRESHOLD_VIEWPORTS) {
        activeGrid.loadMore();
      }
    },
    [activeGrid],
  );

  return { mine, liked, assets, photos, activeGrid, onScroll, resolveMineLikedSeed };
}
