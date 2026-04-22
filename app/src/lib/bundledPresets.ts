// Bundled starter presets for polaroid/multi layouts. These ship inside
// the APK as .frame.preset assets and are extracted at first use so the
// editor can load them through the same `loadPreset` path as user presets.

import { Asset } from 'expo-asset';

import { Operation, Preset } from './operations';
import { loadPreset } from './preset';

const SOURCES: Record<string, number> = {
  'polaroid/pv': require('@/assets/presets/polaroid-pv.frame.preset'),
  'polaroid/ph': require('@/assets/presets/polaroid-ph.frame.preset'),
  'multi/mv': require('@/assets/presets/multi-mv.frame.preset'),
  'multi/msq': require('@/assets/presets/multi-msq.frame.preset'),
  'multi/mh': require('@/assets/presets/multi-mh.frame.preset'),
};

export function hasBundledPreset(type: string, layout: string): boolean {
  return `${type}/${layout}` in SOURCES;
}

/**
 * Resolve the bundled .frame.preset for a (type, layout) combo and return
 * the loaded preset with asset paths rewritten to local file URIs.
 */
export async function loadBundledPreset(
  type: string,
  layout: string,
): Promise<{ preset: Preset; operations: Operation[] }> {
  const mod = SOURCES[`${type}/${layout}`];
  if (!mod) throw new Error(`No bundled preset for ${type}/${layout}`);
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const loaded = await loadPreset(uri);
  return { preset: loaded.preset, operations: loaded.resolvedOperations };
}
