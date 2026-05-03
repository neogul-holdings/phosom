// Sticker-creator orchestration.
//
// Owns the modal-open state, the rail-refresh counter, and three
// callbacks the editor passes down: opening the wizard, completing
// it (ingest + drop on canvas), and long-pressing an existing user
// sticker for deletion. Pulled out so editor.tsx doesn't have to
// bundle the imports for confirmDeleteFrame, addUserSticker, etc.

import { useCallback, useState } from 'react';

import {
  addUserSticker,
  deleteUserSticker,
  type UserSticker,
} from '@/lib/assets/UserStickerStore';
import { alertActionFailed, confirmDeleteFrame } from '@/lib/dialogs';

type Args = {
  /** Adds a sticker drawImage op at the canvas's default sticker spot. */
  addSticker: (uri: string) => void;
};

export type StickerCreatorController = {
  open: boolean;
  refreshKey: number;
  onRequestOpen: () => void;
  onClose: () => void;
  onLongPressUserSticker: (sticker: UserSticker) => void;
  onComplete: (uri: string, options: { removedBackground: boolean }) => Promise<void>;
};

export function useStickerCreator({ addSticker }: Args): StickerCreatorController {
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Signature matches StickerCreatorModal's onComplete prop. The
  // `removedBackground` flag isn't surfaced anywhere yet; accept it
  // explicitly so the contract is visible at the call site.
  const onComplete = useCallback(
    async (uri: string, _options: { removedBackground: boolean }) => {
      try {
        const sticker = await addUserSticker(uri);
        setOpen(false);
        setRefreshKey((n) => n + 1);
        // Drop the freshly-added sticker on the canvas as a sensible
        // default — the user just expressed intent to use it.
        addSticker(sticker.uri);
      } catch (e) {
        alertActionFailed('스티커 저장 실패', e);
      }
    },
    [addSticker],
  );

  const onLongPressUserSticker = useCallback((sticker: UserSticker) => {
    confirmDeleteFrame({
      name: '스티커',
      onDelete: async () => {
        try {
          await deleteUserSticker(sticker.id);
          setRefreshKey((n) => n + 1);
        } catch (e) {
          alertActionFailed('삭제 실패', e);
        }
      },
    });
  }, []);

  return {
    open,
    refreshKey,
    onRequestOpen: useCallback(() => setOpen(true), []),
    onClose: useCallback(() => setOpen(false), []),
    onLongPressUserSticker,
    onComplete,
  };
}
