// "Restore to remote original" for a downloaded-then-edited frame.
//
// Editing a downloaded server frame writes the working copy to
// PRESETS_DIR keyed by the same shareId, while the pristine download
// stays in the server cache (SERVER_CACHE_DIR) — see S14P31F201-432.
// So restoring is: make sure the original bytes are on disk, drop the
// edited local copy, and let the detail screen re-resolve to the cached
// (or freshly re-fetched) original.

import { useCallback, useState } from 'react';

import { isLikelyShareId } from '@/online/frames/hooks/useFrameDetail';
import { resolveServerPresetUri } from '@/online/frames/presetDownload';
import { alertActionFailed, confirmRestoreOriginal } from '@/lib/dialogs';
import { deletePreset } from '@/lib/preset';

type Args = {
  presetId: string | undefined;
  /** True when the on-disk copy is a user preset (PRESETS_DIR). */
  isLocalUserPreset: boolean;
  displayName: string;
  /** Re-run the detail screen's resolve effects after restoring. */
  reload: () => void;
};

export type FrameDetailRestore = {
  /** A downloaded frame that has a local (edited) copy can be reverted. */
  canRestore: boolean;
  restoring: boolean;
  handleRestore: () => void;
};

export function useFrameDetailRestore({
  presetId,
  isLocalUserPreset,
  displayName,
  reload,
}: Args): FrameDetailRestore {
  const [restoring, setRestoring] = useState(false);

  // Only downloaded frames carry a shareId-shaped id; a user's own
  // creation uses the "preset-…" prefix and has no remote original.
  const canRestore = isLocalUserPreset && !!presetId && isLikelyShareId(presetId);

  const handleRestore = useCallback(() => {
    if (!presetId || !canRestore || restoring) return;
    confirmRestoreOriginal({
      name: displayName,
      onRestore: async () => {
        setRestoring(true);
        console.log(`[phosom:frames] restore original shareId=${presetId}`);
        try {
          // Ensure the pristine original is on disk BEFORE dropping the
          // edited copy. A cache hit is offline-safe; a miss fetches from
          // the server. If this throws (offline + cache evicted) we abort
          // without touching the user's edits.
          await resolveServerPresetUri(presetId);
          await deletePreset(presetId);
          console.log(`[phosom:frames] restore done shareId=${presetId}`);
          reload();
        } catch (e) {
          console.warn(`[phosom:frames] restore failed shareId=${presetId}`, e);
          alertActionFailed('원본 복원 실패', e);
        } finally {
          setRestoring(false);
        }
      },
    });
  }, [presetId, canRestore, restoring, displayName, reload]);

  return { canRestore, restoring, handleRestore };
}
