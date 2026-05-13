import { useCallback } from 'react';

import { type Frame, type FrameDetailData } from '@/online';
import { toggleFrameLike } from '@/lib/frameLike';

type Args = {
  serverFrame: Frame | null;
  setServerFrame: FrameDetailData['setServerFrame'];
  online: boolean;
};

/**
 * 프레임 상세 화면의 좋아요 토글 훅. 단일 Frame 객체를 setServerFrame
 * 으로 옵티미스틱 갱신 + 실패 시 롤백한다. 토글 워크플로 본체는
 * lib/frameLike.toggleFrameLike에 위임 — 이 훅은 Frame 객체에 likedByMe
 * 와 likeCount를 어떻게 패치할지만 책임진다.
 *
 * Note: likeCount는 server response에 정상 노출되지만 detail 응답엔
 * 아직 포함 안 돼 0으로 시작할 수 있다. 토글로 ±1만 반영해도 detail
 * 화면에 카운트 표시 UI가 없으므로 영향 없음.
 */
export function useFrameDetailLike({ serverFrame, setServerFrame, online }: Args) {
  const handleToggleLike = useCallback(async () => {
    if (!serverFrame) return;
    const prev = serverFrame;
    const wasLiked = prev.likedByMe ?? false;

    const applyLike = (liked: boolean) => {
      setServerFrame((cur) => {
        if (!cur) return cur;
        const delta = liked && !(cur.likedByMe ?? false) ? 1
          : !liked && (cur.likedByMe ?? false) ? -1 : 0;
        return {
          ...cur,
          likedByMe: liked,
          likeCount: Math.max(0, cur.likeCount + delta),
        };
      });
    };

    await toggleFrameLike({
      frameId: prev.id,
      serverId: prev.serverId,
      wasLiked,
      online,
      applyOptimistic: applyLike,
      applyRollback: applyLike,
    });
  }, [serverFrame, setServerFrame, online]);

  return { handleToggleLike };
}
