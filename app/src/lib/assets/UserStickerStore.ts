// User-curated sticker collection.
//
// Stickers are first-class long-lived assets: they survive across
// presets and across editor sessions. Each sticker row pins its
// AssetStore entry through asset_refs with a per-sticker owner
// ('sticker:<id>'), so removing one sticker drops only that pin —
// other stickers that happen to share the same bytes keep their own.
//
// Both user_stickers.asset_hash and asset_refs.hash carry FK
// constraints back to assets(hash) ON DELETE CASCADE, so a future
// gcAssets that reclaims an orphaned hash will cascade into both.

import { ingestAsset, unpinOwner } from './AssetStore';
import { tryResolveAssetSource } from '../assetResolve';
import {
  type AssetSource,
  makeContentAddressedSource,
} from '../assetSource';
import { getDb } from '../db';
import { asFileUri } from '../fileUri';

export type UserSticker = {
  id: string;
  source: AssetSource;
  /** Resolved file URI for ExpoImage. */
  uri: string;
  createdAt: number;
};

type Row = {
  id: string;
  asset_hash: string;
  asset_ext: string;
  created_at: number;
};

/**
 * Hydrate a row, dropping it (returning null) when the asset is no
 * longer on disk. The caller filters out the nulls so the public
 * UserSticker has a usable uri.
 */
function rowToSticker(row: Row): UserSticker | null {
  const source = makeContentAddressedSource(row.asset_hash, row.asset_ext);
  const uri = tryResolveAssetSource(source, {});
  if (!uri) return null;
  return { id: row.id, source, uri, createdAt: row.created_at };
}

function makeId(): string {
  return `sticker-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function ownerFor(stickerId: string): string {
  return `sticker:${stickerId}`;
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
    'INSERT INTO user_stickers (id, asset_hash, asset_ext, created_at) VALUES (?, ?, ?, ?)',
    id,
    ingested.hash,
    ingested.ext,
    createdAt,
  );
  await db.runAsync(
    'INSERT OR IGNORE INTO asset_refs (hash, owner) VALUES (?, ?)',
    ingested.hash,
    ownerFor(id),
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
    'SELECT id, asset_hash, asset_ext, created_at FROM user_stickers ORDER BY created_at DESC',
  );
  return rows
    .map(rowToSticker)
    .filter((s): s is UserSticker => !!s);
}

/**
 * Drop a sticker by id. The asset itself stays alive until no other
 * pin references its hash; gcAssets handles the eventual cleanup.
 */
export async function deleteUserSticker(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM user_stickers WHERE id = ?', id);
  await unpinOwner(ownerFor(id));
}
