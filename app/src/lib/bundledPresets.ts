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

// Keys are `<type>/<layout>` where <layout> is the short id used by the
// create flow (see create-layout.tsx). Files live under templates/ with
// full-word layout names for readability — the key ↔ filename mapping is
// intentional and documented here.
const STARTER_SOURCES: Record<string, number> = {
  'polaroid/pv': require('@/assets/presets/templates/polaroid-vertical.frame.preset'),
  'polaroid/ph': require('@/assets/presets/templates/polaroid-horizontal.frame.preset'),
  'multi/mv': require('@/assets/presets/templates/multi-vertical.frame.preset'),
  'multi/msq': require('@/assets/presets/templates/multi-square.frame.preset'),
  'multi/mh': require('@/assets/presets/templates/multi-horizontal.frame.preset'),
};

// Content presets live in assets/presets/content/<id>.frame.preset with
// their thumbnail co-located as <id>.png. Keep the id stable across the
// pair — resolveBundledThumbnail() relies on the basename convention.
const CONTENT_SOURCES: Record<string, number> = {
  'comic-3cut': require('@/assets/presets/content/comic-3cut.frame.preset'),
  'comic-2cut': require('@/assets/presets/content/comic-2cut.frame.preset'),
  'jp-drivers-license': require('@/assets/presets/content/jp-drivers-license.frame.preset'),
  'pepe-sweat': require('@/assets/presets/content/pepe-sweat.frame.preset'),
  'polaroid-portrait': require('@/assets/presets/content/polaroid-portrait.frame.preset'),
};

const CONTENT_THUMBNAILS: Record<string, number> = {
  'comic-3cut': require('@/assets/presets/content/comic-3cut.png'),
  'comic-2cut': require('@/assets/presets/content/comic-2cut.png'),
  'jp-drivers-license': require('@/assets/presets/content/jp-drivers-license.png'),
  'pepe-sweat': require('@/assets/presets/content/pepe-sweat.png'),
  'polaroid-portrait': require('@/assets/presets/content/polaroid-portrait.png'),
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

/** Module id for the bundled thumbnail, if any. */
export function getBundledThumbnailSource(id: string): number | undefined {
  return CONTENT_THUMBNAILS[id];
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
