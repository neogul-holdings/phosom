// Document-picker driven `.frame.preset` import flow used by the mypage
// route's "가져오기" button. Owns:
//   - the in-flight `importing` flag so rapid taps don't double-fire
//     the document picker
//   - extension validation (only `.frame.preset` accepted)
//   - dispatch to importPreset, then reloadLocalFrames so the new
//     entry surfaces on screen immediately
//   - success toast (carrying the imported preset's display name) and
//     a callback hook for the caller to switch into the 'frames' tab

import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useState } from 'react';

import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { alertActionFailed } from '@/lib/dialogs';
import { importPreset } from '@/lib/preset';

import type { LocalFrame } from './useMyPageData';

type Args = {
  /** Re-runs after a successful import so the freshly added preset shows
      up in the local list — the resolved entries are also used to
      surface the imported preset's display name in the success toast. */
  reloadLocalFrames: () => Promise<LocalFrame[]>;
  /** Called after a successful import (typically `setTab('frames')`). */
  onImported: () => void;
};

export type ImportPresetState = {
  importing: boolean;
  handleImport: () => Promise<void>;
};

export function useImportPreset({ reloadLocalFrames, onImported }: Args): ImportPresetState {
  const dialog = useDialog();
  const toast = useToast();
  const [importing, setImporting] = useState(false);

  const handleImport = useCallback(async () => {
    if (importing) return;
    setImporting(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      if (!asset.name.endsWith('.frame.preset')) {
        void dialog.alert({
          title: '가져오기 실패',
          message: '.frame.preset 파일만 가져올 수 있어요.',
        });
        return;
      }
      const importedId = await importPreset(asset.uri);
      const entries = await reloadLocalFrames();
      onImported();
      const importedName = entries.find((e) => e.presetId === importedId)?.name ?? '프레임';
      toast.show({
        kind: 'success',
        message: `"${importedName}" 프레임이 추가되었어요.`,
      });
    } catch (e) {
      alertActionFailed('가져오기 실패', e);
    } finally {
      setImporting(false);
    }
  }, [importing, reloadLocalFrames, onImported, dialog, toast]);

  return { importing, handleImport };
}
