import { useCallback } from 'react';

import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed } from '@/lib/dialogs';

type Args = {
  download: () => Promise<void>;
  online: boolean;
};

export function useFrameDetailDownload({ download, online }: Args) {
  const toast = useToast();

  const handleDownload = useCallback(async () => {
    if (!online) {
      toast.show({ kind: 'info', message: '오프라인이라 다운로드는 잠시 쉬어가요.' });
      return;
    }
    try {
      await download();
      toast.show({ kind: 'success', message: '다운로드 완료' });
    } catch (e) {
      alertActionFailed('다운로드 실패', e);
    }
  }, [online, download, toast]);

  // Server frames gate the shoot/edit/export buttons until the preset
  // bytes are local. Tapping a gated button surfaces this nudge.
  const handleBlockedAction = useCallback(() => {
    toast.show({ kind: 'info', message: '먼저 다운로드해주세요.' });
  }, [toast]);

  return { handleDownload, handleBlockedAction };
}
