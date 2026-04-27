// Download a server-hosted frame preset to the local cache so it can
// be passed to `loadPreset` like any bundled asset.
//
// The cache key is the frame id; once a preset is cached we skip the
// network round-trip and the /download event (the server counts one
// download per successful POST /api/frames/{id}/download — we don't
// want to inflate that by re-downloading on every detail view).
//
// If the cached file is missing or the server URL expired, we
// re-request and refresh the cache.

import * as FileSystem from 'expo-file-system/legacy';

import { recordDownload } from './frames';

function cachePath(id: string): string {
  return `${FileSystem.cacheDirectory}frames/${id}.frame.preset`;
}

async function ensureCacheDir(): Promise<void> {
  const dir = `${FileSystem.cacheDirectory}frames`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
}

/**
 * Resolve a server frame id to a local preset file URI. First call for
 * a given id will hit the server + R2 and increment the download
 * counter; subsequent calls reuse the cached file.
 */
export async function resolveServerPresetUri(id: string): Promise<string> {
  await ensureCacheDir();
  const dest = cachePath(id);
  const existing = await FileSystem.getInfoAsync(dest);
  if (existing.exists && existing.size > 0) {
    return dest;
  }
  const { presetUrl } = await recordDownload(id);
  const { uri } = await FileSystem.downloadAsync(presetUrl, dest);
  return uri;
}

/** Drop the cached preset for an id — used when a user wants a fresh copy. */
export async function invalidateCachedPreset(id: string): Promise<void> {
  const dest = cachePath(id);
  const info = await FileSystem.getInfoAsync(dest);
  if (info.exists) {
    await FileSystem.deleteAsync(dest, { idempotent: true });
  }
}
