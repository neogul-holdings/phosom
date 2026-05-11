// Resolves the editor's initial Preset before the body mounts. The
// outer EditorScreen splits this from the body so the body's state
// machine can rely on a concrete, canvas-first Preset from the start
// rather than re-checking for null on every render.
//
// Four entry paths, in priority order:
//   1. `draftId` — resume an autosaved draft. The preset.meta.id
//      matches the draftId so subsequent saveDraft calls overwrite
//      the same archive instead of forking a new draft on resume.
//   2. `presetId` — open an existing canonical preset (bundled,
//      local, or cached-server) via loadPresetById.
//   3. bundled `type`/`layout` — polaroid / multi etc. shipped with
//      the app; loadBundledPreset extracts on demand.
//   4. fallback — synthesize a starter preset via the factory.
//
// Effect is cancellable: a re-render that flips one of the deps drops
// any in-flight load so a stale preset never wins the race.

import { useEffect, useState } from 'react';

import { hasBundledPreset, loadBundledPreset } from '@/lib/bundledPresets';
import { loadDraft } from '@/lib/drafts';
import { Preset } from '@/lib/operations';
import { buildStarterPreset } from '@/lib/presetFactory';
import { loadPresetById } from '@/lib/presetSource';

type Args = {
  type: string;
  layout: string;
  presetId?: string;
  draftId?: string;
  /** Optional — only honored on the starter-preset fallback path. */
  width?: string;
  height?: string;
};

export type PresetInitializerState = {
  initial: Preset | null;
  extractDir: string | undefined;
  error: string | null;
};

export function usePresetInitializer({
  type,
  layout,
  presetId,
  draftId,
  width,
  height,
}: Args): PresetInitializerState {
  const [initial, setInitial] = useState<Preset | null>(null);
  const [extractDir, setExtractDir] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (draftId) {
          const loaded = await loadDraft(draftId);
          if (!cancelled) {
            setInitial(loaded.preset);
            setExtractDir(loaded.extractDir);
          }
          return;
        }
        if (presetId) {
          // loadPresetById covers bundled / local / cached-server in
          // a single resolver — see lib/presetSource.ts for the
          // canonical resolution order.
          const loaded = await loadPresetById(presetId);
          if (!loaded) {
            if (!cancelled) {
              setError('프리셋을 찾을 수 없어요. 먼저 다운로드해주세요.');
            }
            return;
          }
          if (!cancelled) {
            setInitial(loaded.preset);
            setExtractDir(loaded.extractDir);
          }
          return;
        }
        if (hasBundledPreset(type, layout)) {
          const { preset, extractDir: bundledDir } = await loadBundledPreset(type, layout);
          if (!cancelled) {
            setInitial(preset);
            setExtractDir(bundledDir);
          }
          return;
        }
        const built = buildStarterPreset({
          // EditorScreen forwards the URL param string directly; the
          // factory narrows it to its own enum at the boundary, so we
          // keep the same `as any` cast the route used.
          type: type as any,
          layout,
          width: width ? Number(width) : undefined,
          height: height ? Number(height) : undefined,
        });
        if (!cancelled) {
          setInitial(built);
          setExtractDir(undefined);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'failed to load preset');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [type, layout, width, height, presetId, draftId]);

  return { initial, extractDir, error };
}
