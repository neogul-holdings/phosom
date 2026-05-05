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

import { Directory, File, Paths } from 'expo-file-system';

import { recordDownload } from './api';

function cacheDir(): Directory {
  return new Directory(Paths.cache, 'frames');
}

function cacheFile(id: string): File {
  return new File(cacheDir(), `${id}.frame.preset`);
}

function ensureCacheDir(): void {
  const dir = cacheDir();
  if (!dir.exists) dir.create({ intermediates: true });
}

/**
 * Resolve a server frame id to a local preset file URI. First call for
 * a given id will hit the server + R2 and increment the download
 * counter; subsequent calls reuse the cached file.
 */
export async function resolveServerPresetUri(id: string): Promise<string> {
  ensureCacheDir();
  const dest = cacheFile(id);
  if (dest.exists && dest.size > 0) {
    return dest.uri;
  }
  const { presetUrl } = await recordDownload(id);
  // downloadFileAsync streams the response straight into the destination
  // file; no base64 round-trip and partial files are cleaned up on failure.
  const downloaded = await File.downloadFileAsync(presetUrl, dest, { idempotent: true });
  return downloaded.uri;
}

/** True when we already have the preset bytes for this server frame on disk. */
export function hasCachedServerPreset(id: string): boolean {
  const dest = cacheFile(id);
  return dest.exists && dest.size > 0;
}

/**
 * Cache-only counterpart to {@link resolveServerPresetUri}: returns the
 * local file URI when the preset bytes are already on disk, or null
 * otherwise. Never touches the network and never increments the
 * download counter — use this on the detail screen where the user has
 * not yet pressed the explicit download button.
 */
export function getCachedServerPresetUri(id: string): string | null {
  const dest = cacheFile(id);
  if (dest.exists && dest.size > 0) return dest.uri;
  return null;
}

/** Drop the cached preset for an id — used when a user wants a fresh copy. */
export async function invalidateCachedPreset(id: string): Promise<void> {
  const dest = cacheFile(id);
  if (dest.exists) dest.delete();
}
