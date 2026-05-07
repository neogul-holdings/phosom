import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { isSignedIn, uploadFrame } from '@/online';
import { useDialog } from '@/components/dialog/DialogProvider';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';
import { getCanvasOp } from '@/lib/operations';
import { deletePreset, type LoadedPreset } from '@/lib/preset';

type Args = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  canUpload: boolean;
  promptUpload: string | undefined;
};

export function useFrameDetailUpload({
  loaded,
  resolvedPath,
  canUpload,
  promptUpload,
}: Args) {
  const dialog = useDialog();
  const [uploading, setUploading] = useState(false);
  const [askedUpload, setAskedUpload] = useState(false);

  const upload = useCallback(async () => {
    if (!loaded || !resolvedPath || uploading) return;
    if (!(await isSignedIn())) {
      promptLogin('게시하려면 먼저 로그인해 주세요.');
      return;
    }
    const canvasOp = getCanvasOp(loaded.preset);
    if (!canvasOp) {
      void dialog.alert({ title: '게시 실패', message: '프레임 크기를 확인할 수 없어요.' });
      return;
    }
    if (!loaded.thumbnailUri) {
      void dialog.alert({
        title: '게시 실패',
        message: '썸네일이 없어요. 에디터에서 다시 저장해 주세요.',
      });
      return;
    }
    setUploading(true);
    try {
      const frame = await uploadFrame({
        presetUri: resolvedPath,
        thumbnailUri: loaded.thumbnailUri,
        name: loaded.preset.meta.name,
        description: loaded.preset.meta.description,
        width: canvasOp.width,
        height: canvasOp.height,
      });
      // The server now hosts the frame — drop the local copy so 내 프레임
      // doesn't show duplicate tiles.
      await deletePreset(resolvedPath).catch(() => {});
      router.replace({ pathname: '/frame-detail', params: { presetId: frame.id } });
    } catch (e) {
      alertActionFailed('게시 실패', e);
    } finally {
      setUploading(false);
    }
  }, [loaded, resolvedPath, uploading, dialog]);

  // After saving from the editor/register flow we land here with
  // promptUpload=1. Ask once whether to publish; "지금 게시" is listed
  // first so platforms that bold the leading button highlight it.
  useEffect(() => {
    if (askedUpload) return;
    if (promptUpload !== '1') return;
    if (!canUpload) return;
    setAskedUpload(true);
    void dialog
      .confirm({
        title: '온라인에 게시할까요?',
        message: `"${loaded!.preset.meta.name}" 프레임을 모두에게 공개합니다.`,
        confirmText: '지금 게시',
        cancelText: '나중에',
      })
      .then((ok) => {
        if (ok) void upload();
      });
  }, [promptUpload, canUpload, askedUpload, dialog, loaded, upload]);

  return { uploading, upload };
}
