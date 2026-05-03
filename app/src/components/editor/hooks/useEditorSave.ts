// Editor save flow.
//
// Two paths:
//   - Edit (presetPath given): pack the updated preset locally and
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
import { EditorSession } from '@/lib/editorSession';
import type { Preset } from '@/lib/operations';
import { packPreset } from '@/lib/preset';

type Args = {
  preset: Preset;
  presetPath: string | undefined;
  canvasRef: React.RefObject<EditorCanvasHandle | null>;
  /** Clear selection so SelectionFrame/handles/popover are not in the thumbnail. */
  clearSelection: () => void;
};

export function useEditorSave({ preset, presetPath, canvasRef, clearSelection }: Args) {
  return useCallback(async () => {
    try {
      // Drop the selection chrome before capturing — otherwise the bbox
      // border, corner dots, rotation handle, and popover bake into the
      // thumbnail. Wait one frame so React commits the unselect.
      clearSelection();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const thumb = await canvasRef.current?.capture({ format: 'png' });
      const updatedPreset = {
        ...preset,
        meta: { ...preset.meta, updatedAt: Date.now() },
      };

      if (presetPath) {
        const path = await packPreset({
          preset: updatedPreset,
          thumbnailUri: thumb ?? undefined,
        });
        router.replace({
          pathname: '/frame-detail',
          params: { presetPath: path, promptUpload: '1' },
        });
      } else {
        EditorSession.set({ preset: updatedPreset, thumbnailUri: thumb ?? '' });
        router.push('/frame-register');
      }
    } catch (e) {
      console.warn('save failed', e);
      alertActionFailed('저장 실패', e);
    }
  }, [preset, presetPath, canvasRef, clearSelection]);
}
