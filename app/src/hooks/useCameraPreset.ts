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

const TAG = '[phosom:cameraPreset]';

type Args = {
  presetId?: string;
  type?: PresetType;
  layout?: string;
};

export type CameraPresetState = {
  preset: Preset | null;
  extractDir: string | undefined;
  /** true while the preset is being resolved (loadPresetById in flight). */
  loading: boolean;
  /** Non-null when the requested preset couldn't be loaded and a starter
      preset was used instead. The caller can surface a toast/banner. */
  fallbackReason: string | null;
};

export function useCameraPreset({ presetId, type, layout }: Args): CameraPresetState {
  const [preset, setPreset] = useState<Preset | null>(null);
  const [extractDir, setExtractDir] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setFallbackReason(null);
      if (presetId) {
        try {
          console.log(`${TAG} loading by id=${presetId}`);
          const loaded = await loadPresetById(presetId);
          if (loaded) {
            if (!cancelled) {
              setPreset(loaded.preset);
              setExtractDir(loaded.extractDir);
              setLoading(false);
              console.log(`${TAG} loaded id=${presetId} type=${loaded.preset.meta.type} canvas=${(loaded.preset.operations[0] as any)?.width}x${(loaded.preset.operations[0] as any)?.height}`);
            }
            return;
          }
          const reason = `요청한 프레임을 찾을 수 없어 기본 프레임으로 대체합니다. (id=${presetId})`;
          console.warn(`${TAG} ${reason}`);
          if (!cancelled) setFallbackReason(reason);
        } catch (e) {
          const reason = `프레임 로드 중 오류가 발생해 기본 프레임으로 대체합니다.`;
          console.warn(`${TAG} ${reason}`, e);
          if (!cancelled) setFallbackReason(reason);
        }
      }
      const starter = buildStarterPreset({
        type: type ?? 'multi',
        layout: layout ?? 'mv',
      });
      if (!cancelled) {
        setPreset(starter);
        setExtractDir(undefined);
        setLoading(false);
        console.log(`${TAG} fallback starter type=${starter.meta.type}`);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetId, type, layout]);

  return { preset, extractDir, loading, fallbackReason };
}
