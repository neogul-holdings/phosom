// Frozen-in-time helpers for parsing v1 (pre-S14P31F201-300) data
// during the v1 → v2 migration. App code MUST NOT import this file —
// it represents an old shape that no longer exists once a database
// has been migrated past v2.
//
// The v1 schema stored absolute file URIs and a single-string AssetSource
// in asset_refs.preset_path / user_stickers.asset_ref. This module only
// knows how to read those; it does not know about the v2 owner / hash
// model or any newer concepts.

import { Paths } from 'expo-file-system';

// Snapshot of where v1 archives lived. These match the directories
// app code uses today; the snapshot is so that future relocations of
// document storage do not retroactively change how we interpret old
// rows. Paths.document.uri itself is the OS-provided dataDir which has
// been stable on Android — captured here for clarity, not protection.
const V1_PRESETS_DIR = Paths.document.uri + 'presets/';
const V1_DRAFTS_DIR = Paths.document.uri + 'drafts/';

const FRAME_PRESET_SUFFIX = '.frame.preset';

export type V1AssetsRow = {
  hash: string;
  ext: string;
  byte_length: number;
  created_at: number;
};

export type V1AssetRefsRow = {
  hash: string;
  preset_path: string;
};

export type V1UserStickersRow = {
  id: string;
  asset_ref: string;
  created_at: number;
};

/**
 * Split a v1 user_stickers.asset_ref or any embedded source into
 * (hash, ext). Accepts both `asset:HASH.EXT` (the original v0 form
 * lazy-migrated by parseStoredSource) and `assets/HASH.EXT` (the
 * canonical form produced by the AssetSource invariant work).
 */
export function parseV1AssetRef(value: string): { hash: string; ext: string } | null {
  let tail: string | null = null;
  if (value.startsWith('asset:')) {
    tail = value.slice('asset:'.length);
  } else if (value.startsWith('assets/')) {
    tail = value.slice('assets/'.length);
  }
  if (!tail) return null;
  const dot = tail.lastIndexOf('.');
  if (dot <= 0 || dot >= tail.length - 1) return null;
  return { hash: tail.slice(0, dot), ext: tail.slice(dot + 1) };
}

/**
 * Translate a v1 asset_refs.preset_path absolute path to a v2 owner
 * string. Returns null for any path that doesn't match the canonical
 * preset/draft archive layout — caller drops the row.
 *
 * The 'sticker:user' synthetic owner used by v1 UserStickerStore is
 * NOT handled here; the migration expands it separately by joining
 * against user_stickers rows.
 */
export function parseV1OwnerFromPath(presetPath: string): string | null {
  if (presetPath.startsWith(V1_PRESETS_DIR) && presetPath.endsWith(FRAME_PRESET_SUFFIX)) {
    const id = presetPath.slice(
      V1_PRESETS_DIR.length,
      presetPath.length - FRAME_PRESET_SUFFIX.length,
    );
    if (!id) return null;
    return `preset:${id}`;
  }
  if (presetPath.startsWith(V1_DRAFTS_DIR) && presetPath.endsWith(FRAME_PRESET_SUFFIX)) {
    const id = presetPath.slice(
      V1_DRAFTS_DIR.length,
      presetPath.length - FRAME_PRESET_SUFFIX.length,
    );
    if (!id) return null;
    return `draft:${id}`;
  }
  return null;
}

/** Sentinel value v1 used to pin all sticker assets under one row. */
export const V1_STICKER_OWNER_SENTINEL = 'sticker:user';
