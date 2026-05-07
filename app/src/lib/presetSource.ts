// Single resolver for "where do this preset's bytes live on disk".
//
// A presetId can refer to one of three things:
//   - bundled  — shipped inside the apk (resolved via expo-asset)
//   - local    — a user-saved or imported archive under PRESETS_DIR
//   - server   — backend-hosted; the bytes are only on disk after an
//                explicit download into the server-preset cache
//
// Every screen that wants to open a preset by id (editor, camera
// session, frame detail, bookmark resolver, …) must go through this
// module. Re-implementing the branching elsewhere is what caused the
// "FileNotFoundException on /presets/<server-uuid>.frame.preset" bug
// in S14P31F201-303 — there is exactly one canonical resolution
// order and we want to keep only one copy of it.
//
// Network is never touched here. Server frames resolve to a cached
// path via {@link getCachedServerPresetUri}; if no download has
// populated the cache yet, the preset is reported as unavailable and
// the caller decides whether to invoke the explicit download flow.

import { File } from 'expo-file-system';

import { getCachedServerPresetUri } from '@/online';

import { hasBundledPresetById, resolveBundledPresetUri } from './bundledPresets';
import { presetPathOf } from './paths';
import { loadPreset, type LoadedPreset } from './preset';

export type PresetSourceKind = 'bundled' | 'local' | 'server-cached';

export type PresetSourceLocation = {
  kind: PresetSourceKind;
  /** Absolute file URI to the .frame.preset archive on disk. */
  path: string;
};

/**
 * Resolve a presetId to its on-disk archive location. Returns null
 * when no local copy is available — for server frames that means a
 * download has not yet been initiated. Pure read; never triggers a
 * network request.
 */
export async function locatePreset(
  presetId: string,
): Promise<PresetSourceLocation | null> {
  if (hasBundledPresetById(presetId)) {
    const path = await resolveBundledPresetUri(presetId);
    return { kind: 'bundled', path };
  }
  const localPath = presetPathOf(presetId);
  if (new File(localPath).exists) {
    return { kind: 'local', path: localPath };
  }
  const cachedServerPath = getCachedServerPresetUri(presetId);
  if (cachedServerPath) {
    return { kind: 'server-cached', path: cachedServerPath };
  }
  return null;
}

/**
 * Load a preset by id, returning null when no local copy is
 * available. Throws on IO / decode errors so callers see the same
 * failure surface as direct {@link loadPreset} calls.
 */
export async function loadPresetById(
  presetId: string,
): Promise<LoadedPreset | null> {
  const loc = await locatePreset(presetId);
  if (!loc) return null;
  return loadPreset(loc.path);
}

/**
 * Load a preset by id and report its source kind alongside the
 * loaded data. Useful when the caller needs both the bytes and a
 * decision about how to treat the preset (e.g. is this a server
 * frame the user can fork into a local copy).
 */
export async function loadPresetByIdWithKind(
  presetId: string,
): Promise<{ loaded: LoadedPreset; kind: PresetSourceKind; path: string } | null> {
  const loc = await locatePreset(presetId);
  if (!loc) return null;
  const loaded = await loadPreset(loc.path);
  return { loaded, kind: loc.kind, path: loc.path };
}
