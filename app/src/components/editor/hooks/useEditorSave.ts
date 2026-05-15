// Editor save flow.
//
// Two paths:
//   - Edit (presetId given): pack the updated preset locally and
//     route to frame-detail with promptUpload=1 so the user can
//     decide whether to publish the result as a new (forked) frame.
//   - New: stash the in-progress preset in EditorSession and push to
//     the register screen so the user can fill in name/description.
//
// Either way the canvas's current rendering is captured as the
// thumbnail before navigation.

import { router } from 'expo-router';
import { useCallback } from 'react';

import type { EditorCanvasHandle } from '@/components/editor/EditorCanvas';
import { alertActionFailed } from '@/lib/dialogs';
import { deleteDraft } from '@/lib/drafts';
import { EditorSession } from '@/lib/editorSession';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';
import type { Preset } from '@/lib/operations';
import { packPreset } from '@/lib/preset';

type Args = {
  /** Getter for the latest preset. A getter (rather than a Preset
      value) lets the caller hand us a ref-backed reader, so an
      upstream auto-commit that mutates preset state right before
      save() runs (e.g. flushing pending drawing strokes) is visible by
      the time we actually read it — instead of being captured stale
      via the useCallback closure. */
  getPreset: () => Preset;
  presetId: string | undefined;
  canvasRef: React.RefObject<EditorCanvasHandle | null>;
  /** Clear selection so SelectionFrame/handles/popover are not in the thumbnail. */
  clearSelection: () => void;
};

export function useEditorSave({ getPreset, presetId, canvasRef, clearSelection }: Args) {
  return useCallback(async () => {
    try {
      // Drop the selection chrome before capturing — otherwise the bbox
      // border, corner dots, rotation handle, and popover bake into the
      // thumbnail. Wait one frame so React commits the unselect.
      clearSelection();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const thumb = await canvasRef.current?.capture({ format: 'png' });
      const preset = getPreset();
      const updatedPreset = {
        ...preset,
        meta: { ...preset.meta, updatedAt: Date.now() },
      };

      if (presetId) {
        await packPreset({
          preset: updatedPreset,
          thumbnailUri: thumb ?? undefined,
        });
        // Edit-mode autosave wrote a parallel archive under DRAFTS_DIR
        // with the same id. Now that the canonical archive is on
        // disk, drop the draft so it doesn't surface in the create
        // tab's "이어서 작업하기" list.
        await deleteDraft(updatedPreset.meta.id).catch((err) => {
          console.warn('[phosom:editor] save: deleteDraft failed', updatedPreset.meta.id, err);
        });
        openFrameDetail({
          presetId: updatedPreset.meta.id,
          promptUpload: true,
          replace: true,
        });
      } else {
        EditorSession.set({ preset: updatedPreset, thumbnailUri: thumb ?? '' });
        router.push('/frame-register');
      }
    } catch (e) {
      console.warn('save failed', e);
      alertActionFailed('저장 실패', e);
    }
  }, [getPreset, presetId, canvasRef, clearSelection]);
}
