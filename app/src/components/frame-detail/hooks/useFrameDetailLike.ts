import { useCallback } from 'react';

import { isSignedIn, toggleLike, type Frame, type FrameDetailData } from '@/online';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';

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
    // Optimistic flip — reconcile with the server's authoritative count.
    const prev = serverFrame;
    const optimisticLiked = !(prev.likedByMe ?? false);
    setServerFrame({
      ...prev,
      likedByMe: optimisticLiked,
      likeCount: prev.likeCount + (optimisticLiked ? 1 : -1),
    });
    try {
      const res = await toggleLike(prev.id);
      setServerFrame((curr) =>
        curr ? { ...curr, likedByMe: res.liked, likeCount: res.likeCount } : curr,
      );
    } catch (e) {
      setServerFrame(prev);
      alertActionFailed('좋아요 실패', e);
    }
  }, [serverFrame, setServerFrame, online, toast]);

  return { handleToggleLike };
}
