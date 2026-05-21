// 홈 큐레이션 화면에 걸쳐 있는 프레임 좋아요 상태를 단일 source of
// truth로 관리하는 훅.
//
// 웹 HomeView의 패턴(zustand likedFrameIds Set + toggleLike)과 동일
// 의도. RN에선 zustand 도입 비용을 피하기 위해 Set을 hook 내부 state로
// 두고, 호출부가 sync(서버 응답에서 likedByMe true인 id 목록 반영)와
// toggle(옵티미스틱 + API + 롤백)을 호출한다.
//
// 같은 프레임이 트렌딩과 신작에 동시에 들어가는 경우(좋아요가 많고
// 최근에 만들어진 프레임)에도 동일 set을 보고 일관된 fill 상태를
// 보장한다.
//
// 토글 워크플로(오프라인/비로그인 가드, 옵티미스틱, 실패 롤백,
// 토스트·로그)는 lib/frameLike.toggleFrameLike에 통합돼 있어 이 훅은
// 콜백 두 개(applyOptimistic / applyRollback)를 주입하기만 한다.

import { useCallback, useEffect, useState } from 'react';

import { useOnlineStatus } from '@/online';
import { entityBus } from '@/lib/entityBus';
import { toggleFrameLike } from '@/lib/frameLike';

export type HomeLikedFramesState = {
  /** 좋아요 누른 frame.id (shareId UUID) 집합. 카드는 has(id)로 fill. */
  likedSet: Set<string>;
  /**
   * 리스트 응답이 들어왔을 때 호출. response.items에 있는 좋아요 표시
   * 상태를 set에 반영하고, 그 응답에 포함된 id 중 likedByMe=false인
   * 항목은 set에서 제거(서버가 정답이다). 다른 리스트의 id에는 영향
   * 없음.
   */
  syncFromList: (items: Array<{ id: string; likedByMe: boolean | null }>) => void;
  /**
   * 옵티미스틱 토글. 토글 워크플로는 lib/frameLike에 위임 — 이 훅은
   * Set 상태만 책임진다.
   */
  toggle: (frame: { id: string; serverId: string }) => Promise<void>;
};

export function useHomeLikedFrames(): HomeLikedFramesState {
  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set());
  const online = useOnlineStatus();

  const syncFromList = useCallback(
    (items: Array<{ id: string; likedByMe: boolean | null }>) => {
      if (items.length === 0) return;
      setLikedSet((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const it of items) {
          if (it.likedByMe === true && !next.has(it.id)) {
            next.add(it.id);
            changed = true;
          } else if (it.likedByMe === false && next.has(it.id)) {
            next.delete(it.id);
            changed = true;
          }
        }
        if (!changed) return prev;
        return next;
      });
    },
    [],
  );

  const applyToSet = useCallback((frameId: string, liked: boolean) => {
    setLikedSet((prev) => {
      const next = new Set(prev);
      if (liked) next.add(frameId);
      else next.delete(frameId);
      return next;
    });
  }, []);

  const toggle = useCallback(
    async (frame: { id: string; serverId: string }) => {
      const wasLiked = likedSet.has(frame.id);
      await toggleFrameLike({
        frameId: frame.id,
        serverId: frame.serverId,
        wasLiked,
        online,
        applyOptimistic: (next) => applyToSet(frame.id, next),
        applyRollback: (restored) => applyToSet(frame.id, restored),
      });
    },
    [likedSet, online, applyToSet],
  );

  // 상세 화면 등 다른 진입점에서 frame 좋아요가 토글된 경우에도 set을
  // 동기화. asset 도메인이나 like 이외 이벤트는 무시.
  useEffect(() => {
    return entityBus.subscribe((e) => {
      if (e.entity !== 'frame' || e.type !== 'like') return;
      applyToSet(e.id, e.liked);
    });
  }, [applyToSet]);

  return { likedSet, syncFromList, toggle };
}
