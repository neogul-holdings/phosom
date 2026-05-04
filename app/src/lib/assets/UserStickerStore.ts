// User-curated sticker collection.
//
// Stickers are first-class long-lived assets: they survive across
// presets and across editor sessions. Each sticker row pins its
// AssetStore entry against gc so the bytes never get reclaimed while
// the row exists. Pinning piggybacks on the existing asset_refs table
// using a synthetic preset_path key — there is no preset file behind
// it, but the row keeps the asset alive.

import { ingestAsset, type AssetRef, resolveAssetRef } from './AssetStore';
import { getDb } from '../db';
import { asFileUri } from '../fileUri';

/** Synthetic preset_path used to pin assets owned by the sticker collection. */
const STICKER_OWNER = 'sticker:user';

export type UserSticker = {
  id: string;
  ref: AssetRef;
  uri: string;
  createdAt: number;
};

type Row = {
  id: string;
  asset_ref: string;
  created_at: number;
};

function rowToSticker(row: Row): UserSticker {
  return {
    id: row.id,
    ref: row.asset_ref,
    uri: resolveAssetRef(row.asset_ref),
    createdAt: row.created_at,
  };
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
    ingested.ref,
    createdAt,
  );
  await db.runAsync(
    'INSERT OR IGNORE INTO asset_refs (hash, preset_path) VALUES (?, ?)',
    ingested.hash,
    STICKER_OWNER,
  );
  return { id, ref: ingested.ref, uri: resolveAssetRef(ingested.ref), createdAt };
}

/** Newest-first list of user-added stickers. */
export async function listUserStickers(): Promise<UserSticker[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, asset_ref, created_at FROM user_stickers ORDER BY created_at DESC',
  );
  return rows.map(rowToSticker);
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
  // Only release the sticker-collection pin when no other sticker still
  // points at this hash (e.g. the user duplicated a sticker bytes-wise).
  const remaining = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM user_stickers WHERE asset_ref = ?',
    row.asset_ref,
  );
  if ((remaining?.count ?? 0) === 0) {
    const hash = row.asset_ref.replace(/^asset:/, '').replace(/\.[^./]+$/, '');
    await db.runAsync(
      'DELETE FROM asset_refs WHERE hash = ? AND preset_path = ?',
      hash,
      STICKER_OWNER,
    );
  }
}

export { STICKER_OWNER };
