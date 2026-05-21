// Owner-only visibility editor for an already-published server frame.
//
// Flow: optimistic flip on the client → PATCH /frames/{serverId}
// {isPublic} → on failure roll back. Mirror of how
// useFrameDetailLike handles an idempotent server toggle.

import { useCallback, useState } from 'react';

import {
  updateFrame,
  type Frame,
  type FrameDetailData,
  type FrameVisibility,
} from '@/online';
import { alertActionFailed } from '@/lib/dialogs';

const TAG = '[phosom:frames]';

type Args = {
  serverFrame: Frame | null;
  setServerFrame: FrameDetailData['setServerFrame'];
};

export function useFrameDetailVisibility({ serverFrame, setServerFrame }: Args) {
  const [pending, setPending] = useState(false);

  const change = useCallback(
    async (next: FrameVisibility) => {
      if (!serverFrame) return;
      if (serverFrame.isPublic === next) return;
      if (pending) return;
      const prev = serverFrame;
      setPending(true);
      console.log(
        `${TAG} visibility change serverId=${prev.serverId} ${prev.isPublic} → ${next}`,
      );
      // Optimistic — roll back on error.
      setServerFrame({ ...prev, isPublic: next });
      try {
        await updateFrame(prev.serverId, { isPublic: next });
        console.log(`${TAG} visibility ok serverId=${prev.serverId}`);
      } catch (e) {
        console.warn(`${TAG} visibility failed serverId=${prev.serverId}`, e);
        setServerFrame(prev);
        alertActionFailed('공개 범위 변경 실패', e);
      } finally {
        setPending(false);
      }
    },
    [serverFrame, setServerFrame, pending],
  );

  return { pending, change };
}
