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

import { useCallback, useState } from 'react';

import {
  isSignedIn,
  likeFrame,
  unlikeFrame,
  useOnlineStatus,
} from '@/online';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';

const TAG = '[phosom:home]';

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
   * 옵티미스틱 토글. set을 즉시 업데이트한 뒤 like/unlike API를 호출.
   * 실패 시 set을 롤백하고 토스트로 알린다. serverId는 백엔드 PK.
   */
  toggle: (frame: { id: string; serverId: string }) => Promise<void>;
};

export function useHomeLikedFrames(): HomeLikedFramesState {
  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set());
  const toast = useToast();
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

  const toggle = useCallback(
    async (frame: { id: string; serverId: string }) => {
      if (!online) {
        toast.show({
          kind: 'info',
          message: '오프라인이라 좋아요는 잠시 쉬어가요.',
        });
        return;
      }
      if (!(await isSignedIn())) {
        promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
        return;
      }
      const wasLiked = likedSet.has(frame.id);
      const optimistic = !wasLiked;
      console.log(
        `${TAG} like toggle id=${frame.id} serverId=${frame.serverId} → ${optimistic ? 'like' : 'unlike'}`,
      );
      setLikedSet((prev) => {
        const next = new Set(prev);
        if (optimistic) next.add(frame.id);
        else next.delete(frame.id);
        return next;
      });
      try {
        if (optimistic) await likeFrame(frame.serverId);
        else await unlikeFrame(frame.serverId);
        console.log(`${TAG} like ok id=${frame.id} liked=${optimistic}`);
      } catch (e) {
        console.warn(`${TAG} like failed id=${frame.id}`, e);
        setLikedSet((prev) => {
          const next = new Set(prev);
          if (wasLiked) next.add(frame.id);
          else next.delete(frame.id);
          return next;
        });
        alertActionFailed('좋아요 실패', e);
      }
    },
    [likedSet, online, toast],
  );

  return { likedSet, syncFromList, toggle };
}
