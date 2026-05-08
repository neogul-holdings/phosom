import { useCallback } from 'react';

import {
  isSignedIn,
  likeFrame,
  unlikeFrame,
  type Frame,
  type FrameDetailData,
} from '@/online';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';

const TAG = '[phosom:frames]';

type Args = {
  serverFrame: Frame | null;
  setServerFrame: FrameDetailData['setServerFrame'];
  online: boolean;
};

export function useFrameDetailLike({ serverFrame, setServerFrame, online }: Args) {
  const toast = useToast();

  const handleToggleLike = useCallback(async () => {
    if (!serverFrame) return;
    if (!online) {
      toast.show({ kind: 'info', message: '오프라인이라 좋아요는 잠시 쉬어가요.' });
      return;
    }
    if (!(await isSignedIn())) {
      promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
      return;
    }
    // The main server splits like into POST/DELETE and returns no body,
    // so the client is the source of truth between requests. We flip
    // optimistically and roll back on error — there's no server count
    // to reconcile against.
    const prev = serverFrame;
    const wasLiked = prev.likedByMe ?? false;
    const optimisticLiked = !wasLiked;
    setServerFrame({
      ...prev,
      likedByMe: optimisticLiked,
      likeCount: prev.likeCount + (optimisticLiked ? 1 : -1),
    });
    console.log(
      `${TAG} like toggle serverId=${prev.serverId} ${wasLiked ? 'unlike' : 'like'}`,
    );
    try {
      if (optimisticLiked) {
        await likeFrame(prev.serverId);
      } else {
        await unlikeFrame(prev.serverId);
      }
      console.log(`${TAG} like ok serverId=${prev.serverId} liked=${optimisticLiked}`);
    } catch (e) {
      console.warn(`${TAG} like failed serverId=${prev.serverId}`, e);
      // Roll back to prior state — client was the only source of truth.
      setServerFrame(prev);
      alertActionFailed('좋아요 실패', e);
    }
  }, [serverFrame, setServerFrame, online, toast]);

  return { handleToggleLike };
}
