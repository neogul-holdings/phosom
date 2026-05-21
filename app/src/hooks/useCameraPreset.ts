// Resolves the preset that drives the camera session.
//
// Priority:
//   1. `presetId` — any kind (bundled, local user, cached-server) via
//      loadPresetById. The shared resolver handles kind branching.
//   2. starter built from `type` / `layout` — fallback when no
//      presetId, or when loadPresetById returned null (e.g. server
//      frame opened without a prior download).
//
// Effect is cancellable: re-renders that flip presetId drop any
// in-flight load so a stale preset never wins the race.

import { useEffect, useState } from 'react';

import { Preset } from '@/lib/operations';
import { PresetType, buildStarterPreset } from '@/lib/presetFactory';
import { loadPresetById } from '@/lib/presetSource';

type Args = {
  presetId?: string;
  type?: PresetType;
  layout?: string;
};

export type CameraPresetState = {
  preset: Preset | null;
  extractDir: string | undefined;
};

export function useCameraPreset({ presetId, type, layout }: Args): CameraPresetState {
  const [preset, setPreset] = useState<Preset | null>(null);
  const [extractDir, setExtractDir] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (presetId) {
        try {
          const loaded = await loadPresetById(presetId);
          if (loaded) {
            if (!cancelled) {
              setPreset(loaded.preset);
              setExtractDir(loaded.extractDir);
            }
            return;
          }
          console.warn('camera-session: preset not on disk, falling back', presetId);
        } catch (e) {
          console.warn('Failed to load preset, falling back', e);
        }
      }
      const starter = buildStarterPreset({
        type: type ?? 'multi',
        layout: layout ?? 'mv',
      });
      if (!cancelled) {
        setPreset(starter);
        setExtractDir(undefined);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetId, type, layout]);

  return { preset, extractDir };
}
