// User-curated sticker collection.
//
// Stickers are first-class long-lived assets: they survive across
// presets and across editor sessions. Each sticker row pins its
// AssetStore entry against gc so the bytes never get reclaimed while
// the row exists. Pinning piggybacks on the existing asset_refs table
// using a synthetic preset_path key — there is no preset file behind
// it, but the row keeps the asset alive.
//
// The DB column `asset_ref` is kept for backwards compatibility; its
// values may be a legacy `asset:HASH.EXT` string from earlier app
// versions. parseStoredSource() migrates those on the fly so the
// public API always exposes an AssetSource.

import { ingestAsset } from './AssetStore';
import { tryResolveAssetSource } from '../assetResolve';
import {
  type AssetSource,
  asAssetSource,
  hashOfAssetSource,
  migrateLegacyAssetScheme,
} from '../assetSource';
import { getDb } from '../db';
import { asFileUri } from '../fileUri';

/** Synthetic preset_path used to pin assets owned by the sticker collection. */
const STICKER_OWNER = 'sticker:user';

export type UserSticker = {
  id: string;
  source: AssetSource;
  /** Resolved file URI for ExpoImage. */
  uri: string;
  createdAt: number;
};

type Row = {
  id: string;
  asset_ref: string;
  created_at: number;
};

function parseStoredSource(raw: string): AssetSource {
  const migrated = migrateLegacyAssetScheme(raw);
  return migrated ?? asAssetSource(raw);
}

/**
 * Hydrate a row, dropping it (returning null) when either the source
 * is malformed or the asset is no longer on disk. The caller filters
 * out the nulls so the public UserSticker has a usable uri.
 */
function rowToSticker(row: Row): UserSticker | null {
  let source: AssetSource;
  try {
    source = parseStoredSource(row.asset_ref);
  } catch {
    return null;
  }
  const uri = tryResolveAssetSource(source, {});
  if (!uri) return null;
  return { id: row.id, source, uri, createdAt: row.created_at };
}

function makeId(): string {
  return `sticker-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Ingest the file at `sourceUri` into the AssetStore and record a
 * sticker row for it. Returns the new sticker including a resolved
 * file URI ready for ExpoImage.
 */
export async function addUserSticker(sourceUri: string): Promise<UserSticker> {
  const ingested = await ingestAsset(asFileUri(sourceUri));
  const id = makeId();
  const createdAt = Date.now();
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO user_stickers (id, asset_ref, created_at) VALUES (?, ?, ?)',
    id,
    ingested.source,
    createdAt,
  );
  await db.runAsync(
    'INSERT OR IGNORE INTO asset_refs (hash, preset_path) VALUES (?, ?)',
    ingested.hash,
    STICKER_OWNER,
  );
  // We just ingested this asset; the store path is guaranteed to exist
  // until at least the next gc pass. resolveAssetSource throwing here
  // would mean the filesystem write that ingestAsset just performed is
  // already gone — bubble it up instead of silently masking.
  const uri = tryResolveAssetSource(ingested.source, {});
  if (!uri) {
    throw new Error('addUserSticker: ingested asset disappeared mid-call');
  }
  return { id, source: ingested.source, uri, createdAt };
}

/** Newest-first list of user-added stickers. Skips rows whose assets are unreadable. */
export async function listUserStickers(): Promise<UserSticker[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, asset_ref, created_at FROM user_stickers ORDER BY created_at DESC',
  );
  return rows
    .map(rowToSticker)
    .filter((s): s is UserSticker => !!s);
}

/**
 * Drop a sticker by id. The asset itself stays pinned until no other
 * sticker rows reference its hash; gc handles the eventual cleanup.
 */
export async function deleteUserSticker(id: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ asset_ref: string }>(
    'SELECT asset_ref FROM user_stickers WHERE id = ?',
    id,
  );
  await db.runAsync('DELETE FROM user_stickers WHERE id = ?', id);
  if (!row) return;
  const remaining = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM user_stickers WHERE asset_ref = ?',
    row.asset_ref,
  );
  if ((remaining?.count ?? 0) > 0) return;
  let source: AssetSource;
  try {
    source = parseStoredSource(row.asset_ref);
  } catch {
    return;
  }
  const hash = hashOfAssetSource(source);
  if (!hash) return;
  await db.runAsync(
    'DELETE FROM asset_refs WHERE hash = ? AND preset_path = ?',
    hash,
    STICKER_OWNER,
  );
}

export { STICKER_OWNER };
