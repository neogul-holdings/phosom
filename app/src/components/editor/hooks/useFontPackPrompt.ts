// One-time bulk font download flow.
//
// Without this prompt, the catalog entries only fetch when the user
// picks a chip — and an unloaded family causes the text op to render
// with no glyphs (the "안 보이는 텍스트" bug). We ask early so the
// user can opt in before they ever press 텍스트 추가.
//
// Decision is persisted via getFontPackDecision/setFontPackDecision so
// the dialog only shows on the first editor entry per device. The hook
// returns the progress state so the route component can render the
// progress modal — keeping the hook headless lets the modal shape live
// in EditorScreen alongside the rest of the chrome.

import { useEffect, useState } from 'react';

import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed } from '@/lib/dialogs';
import { ensureAllFonts, listMissingFontEntries } from '@/lib/fonts/fontLoader';
import { getFontPackDecision, setFontPackDecision } from '@/lib/fonts/fontPackConsent';

export type FontPackPromptState = {
  visible: boolean;
  loaded: number;
  total: number;
};

export function useFontPackPrompt(): FontPackPromptState {
  const dialog = useDialog();
  const toast = useToast();
  const [fontDownload, setFontDownload] = useState<FontPackPromptState>({
    visible: false,
    loaded: 0,
    total: 0,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const decision = await getFontPackDecision();
      if (cancelled || decision !== null) return;
      const missing = listMissingFontEntries();
      if (missing.length === 0) {
        // First-run state with bundled cache somehow already populated —
        // record completion silently and skip the prompt.
        await setFontPackDecision('completed');
        return;
      }
      const totalMb = (
        missing.reduce((sum, e) => sum + e.bytes, 0) / (1024 * 1024)
      ).toFixed(0);
      const ok = await dialog.confirm({
        title: '폰트 받기',
        message: `텍스트 작업에 쓰이는 한글 폰트 ${missing.length}종(약 ${totalMb}MB)을 받아둘까요? 받지 않은 폰트로 글자를 추가하면 화면에 보이지 않을 수 있어요.`,
        confirmText: '지금 받기',
        cancelText: '나중에',
      });
      if (cancelled) return;
      if (!ok) {
        await setFontPackDecision('declined');
        return;
      }
      setFontDownload({ visible: true, loaded: 0, total: missing.length });
      try {
        await ensureAllFonts((loaded, total) => {
          if (cancelled) return;
          setFontDownload({ visible: true, loaded, total });
        });
        if (cancelled) return;
        await setFontPackDecision('completed');
        toast.show({ kind: 'success', message: '폰트를 모두 받았어요.' });
      } catch (e) {
        if (cancelled) return;
        alertActionFailed('폰트 다운로드 실패', e);
      } finally {
        if (!cancelled) setFontDownload((s) => ({ ...s, visible: false }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return fontDownload;
}
