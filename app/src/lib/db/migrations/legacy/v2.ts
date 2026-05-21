// Frozen-in-time helpers for parsing v2 (post-S14P31F201-300) data
// during the v2 → v3 migration. App code MUST NOT import this file.
//
// In v2, three tables still carried path-shaped values that v3 replaces
// with pure identifiers:
//   - preset_index.preset_path  (PK)            — drop, derive id
//   - preset_index.thumbnail_uri                — drop entirely
//   - bookmarks.key + preset_path/preset_id     — drop, single preset_id
//   - captured_photos.uri                       — basename → filename
//
// Bookmarks also carry a discriminator that v3 makes 3-way
// (`bundled` / `server` / `local`). v2 only had `bundled` (covering
// both code-bundled IDs and server-hosted IDs) and `local`. We split
// the v2 `bundled` set against a static snapshot of the actually-bundled
// IDs at the time this migration was authored.

import { Paths } from 'expo-file-system';

const V2_PRESETS_DIR = Paths.document.uri + 'presets/';

const FRAME_PRESET_SUFFIX = '.frame.preset';

export type V2BookmarkRow = {
  key: string;
  kind: string;
  preset_id: string | null;
  preset_path: string | null;
  added_at: number;
};

export type V2CapturedPhotoRow = {
  id: string;
  uri: string;
  preset_id: string | null;
  preset_name: string | null;
  created_at: number;
};

export type V2PresetIndexRow = {
  preset_path: string;
  preset_id: string;
  name: string;
  description: string | null;
  author: string | null;
  thumbnail_uri: string | null;
  updated_at: number;
  indexed_at: number;
};

/**
 * Snapshot of preset IDs that shipped inside the apk at the time this
 * migration was written. Source of truth (going forward) is
 * `bundledPresets.ts` — but that file is app code, which migrations
 * cannot import. Future bundled IDs added after this migration ran
 * will arrive on devices that already crossed v3, so they're handled
 * by the new bookmarks pathway and never need this list.
 */
export const V2_BUNDLED_IDS: ReadonlySet<string> = new Set([
  'comic-3cut',
  'comic-2cut',
  'jp-drivers-license',
  'pepe-sweat',
  'polaroid-portrait',
]);

/**
 * Extract `<id>` from `${PRESETS_DIR}<id>.frame.preset`. Null when the
 * shape doesn't match — caller drops the row.
 */
export function presetIdFromV2Path(presetPath: string): string | null {
  if (!presetPath.startsWith(V2_PRESETS_DIR)) return null;
  if (!presetPath.endsWith(FRAME_PRESET_SUFFIX)) return null;
  const id = presetPath.slice(
    V2_PRESETS_DIR.length,
    presetPath.length - FRAME_PRESET_SUFFIX.length,
  );
  return id || null;
}

/**
 * Reduce a v2 captured_photos.uri to its basename (the part after the
 * last slash). For canonical values this strips a documentDirectory
 * prefix to leave `<id>.<ext>`.
 */
export function filenameFromV2Uri(uri: string): string | null {
  const idx = uri.lastIndexOf('/');
  if (idx < 0) return uri || null;
  const basename = uri.slice(idx + 1);
  return basename || null;
}

/**
 * Map a v2 bookmark row's discriminator to the v3 3-way kind.
 * `local` carries a preset_path (now resolved to preset_id by the
 * caller); `bundled` splits between actually-bundled IDs and server
 * IDs based on {@link V2_BUNDLED_IDS}.
 */
export function classifyV2Bookmark(
  row: V2BookmarkRow,
): { presetId: string; kind: 'bundled' | 'server' | 'local' } | null {
  if (row.kind === 'local') {
    if (!row.preset_path) return null;
    const presetId = presetIdFromV2Path(row.preset_path);
    if (!presetId) return null;
    return { presetId, kind: 'local' };
  }
  if (row.kind === 'bundled') {
    if (!row.preset_id) return null;
    return {
      presetId: row.preset_id,
      kind: V2_BUNDLED_IDS.has(row.preset_id) ? 'bundled' : 'server',
    };
  }
  return null;
}
