// Bundled starter presets shipped inside the APK as .frame.preset assets.
// Two groups:
//   1. "starter" presets keyed by (type, layout) — hidden scaffolding used
//      by the create flow to seed an empty canvas with a known layout.
//   2. "content" presets keyed by flat preset id — real, user-facing frames
//      surfaced in the feed/explore screens.
//
// Both are extracted via Asset.downloadAsync so downstream code can load
// them through the same `loadPreset` pipeline as user-saved presets.

import { Asset } from 'expo-asset';

import { Operation, Preset } from './operations';
import { loadPreset } from './preset';

const STARTER_SOURCES: Record<string, number> = {
  'polaroid/pv': require('@/assets/presets/polaroid-pv.frame.preset'),
  'polaroid/ph': require('@/assets/presets/polaroid-ph.frame.preset'),
  'multi/mv': require('@/assets/presets/multi-mv.frame.preset'),
  'multi/msq': require('@/assets/presets/multi-msq.frame.preset'),
  'multi/mh': require('@/assets/presets/multi-mh.frame.preset'),
};

const CONTENT_SOURCES: Record<string, number> = {
  'comic-3cut': require('@/assets/presets/comic-3cut.frame.preset'),
  'comics-2cut': require('@/assets/presets/comics-2cut.frame.preset'),
  'jp-driver-licence': require('@/assets/presets/jp-driver-licence.frame.preset'),
  'pepe-sweat': require('@/assets/presets/pepe-sweat.frame.preset'),
  'polaroid-portrait': require('@/assets/presets/polaroid-portrait.frame.preset'),
};

export function hasBundledPreset(type: string, layout: string): boolean {
  return `${type}/${layout}` in STARTER_SOURCES;
}

/**
 * Resolve the bundled starter preset for a (type, layout) combo and return
 * the loaded preset with asset paths rewritten to local file URIs.
 */
export async function loadBundledPreset(
  type: string,
  layout: string,
): Promise<{ preset: Preset; operations: Operation[] }> {
  const mod = STARTER_SOURCES[`${type}/${layout}`];
  if (!mod) throw new Error(`No bundled preset for ${type}/${layout}`);
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const loaded = await loadPreset(uri);
  return { preset: loaded.preset, operations: loaded.resolvedOperations };
}

export function hasBundledPresetById(id: string): boolean {
  return id in CONTENT_SOURCES;
}

/**
 * Resolve a content preset id to a local file URI that can be passed to
 * `loadPreset`. Downloads the bundled asset on first access.
 */
export async function resolveBundledPresetUri(id: string): Promise<string> {
  const mod = CONTENT_SOURCES[id];
  if (!mod) throw new Error(`No bundled preset for id ${id}`);
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
