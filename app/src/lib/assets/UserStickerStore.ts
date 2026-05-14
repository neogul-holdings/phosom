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
//
// Server-link columns
// -------------------
// `server_id` + `image_url` (added in schema v7) record whether the
// sticker has a counterpart on the main server. The two columns travel
// together:
//   - both NULL → local-only, never published. Lost on uninstall.
//   - both set → published (or synced from server). Bytes may or may
//     not be on disk yet; `asset_hash` is NULL until the first ingest.
//
// During remote sync we insert rows with image_url filled but
// asset_hash = NULL — the rail renders from the CDN URL until the
// user actually drops the sticker on the canvas, at which point
// ingestSyncedStickerBytes() pulls + content-addresses the bytes.

import { ingestAsset, ownerForSticker, unpinOwner } from './AssetStore';
import { tryResolveAssetSource } from '../assetResolve';
import {
  type AssetSource,
  makeContentAddressedSource,
} from '../assetSource';
import { getDb } from '../db';
import { asFileUri } from '../fileUri';

const TAG = '[phosom:stickers]';

export type UserSticker = {
  id: string;
  /** Content-addressed source for the bytes. Undefined when the row
     is server-synced but the bytes haven't been downloaded yet — use
     `imageUrl` to render until the first ingest. */
  source?: AssetSource;
  /** Resolved file URI for ExpoImage when bytes are on disk; falls
     back to `imageUrl` (remote CDN) when not yet ingested. */
  uri: string;
  /** Server PK as string. NULL on local-only stickers. */
  serverId: string | null;
  /** CDN URL of the published sticker. NULL on local-only. */
  imageUrl: string | null;
  createdAt: number;
};

type Row = {
  id: string;
  asset_hash: string | null;
  asset_ext: string;
  created_at: number;
  server_id: string | null;
  image_url: string | null;
};

/**
 * Hydrate a row into a UserSticker. Returns null only when the row is
 * unusable — i.e. local-only (no server_id/image_url) AND its bytes are
 * gone from disk. Server-synced rows always have a fallback uri via
 * image_url, so they survive a missing local file by re-rendering from
 * the CDN until the next ingest.
 */
function rowToSticker(row: Row): UserSticker | null {
  if (row.asset_hash) {
    const source = makeContentAddressedSource(row.asset_hash, row.asset_ext);
    const localUri = tryResolveAssetSource(source, {});
    if (localUri) {
      return {
        id: row.id,
        source,
        uri: localUri,
        serverId: row.server_id,
        imageUrl: row.image_url,
        createdAt: row.created_at,
      };
    }
    // Hash recorded but file vanished. If we have a CDN URL, fall through
    // to the remote-uri branch below; otherwise the row is dead.
    if (!row.image_url) return null;
  }
  if (row.image_url) {
    return {
      id: row.id,
      source: undefined,
      uri: row.image_url,
      serverId: row.server_id,
      imageUrl: row.image_url,
      createdAt: row.created_at,
    };
  }
  return null;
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
  console.log(`${TAG} addUserSticker ingest start uri=${sourceUri}`);
  const ingested = await ingestAsset(asFileUri(sourceUri));
  const id = makeId();
  const createdAt = Date.now();
  const db = await getDb();
  console.log(
    `${TAG} addUserSticker insert id=${id} hash=${ingested.hash.slice(0, 8)} ext=${ingested.ext}`,
  );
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
    ownerForSticker(id),
  );
  // We just ingested this asset; the store path is guaranteed to exist
  // until at least the next gc pass. resolveAssetSource throwing here
  // would mean the filesystem write that ingestAsset just performed is
  // already gone — bubble it up instead of silently masking.
  const uri = tryResolveAssetSource(ingested.source, {});
  if (!uri) {
    throw new Error('addUserSticker: ingested asset disappeared mid-call');
  }
  return {
    id,
    source: ingested.source,
    uri,
    serverId: null,
    imageUrl: null,
    createdAt,
  };
}

/** Newest-first list of user-added stickers. Skips rows whose assets are unreadable. */
export async function listUserStickers(): Promise<UserSticker[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT id, asset_hash, asset_ext, created_at, server_id, image_url
     FROM user_stickers ORDER BY created_at DESC`,
  );
  const result = rows
    .map(rowToSticker)
    .filter((s): s is UserSticker => !!s);
  const remoteOnly = result.filter((s) => !s.source).length;
  console.log(
    `${TAG} listUserStickers rows=${rows.length} usable=${result.length} remoteOnly=${remoteOnly}`,
  );
  return result;
}

/**
 * Stamp a local sticker row with the server identifiers returned by
 * publishSticker. Called from the publish path so subsequent
 * syncRemoteStickers() runs can match the row by server_id and skip
 * re-inserting a duplicate after the user reinstalls.
 */
export async function attachServerIdToUserSticker(
  localId: string,
  serverId: string,
  imageUrl: string,
): Promise<void> {
  const db = await getDb();
  console.log(
    `${TAG} attachServerId localId=${localId} serverId=${serverId}`,
  );
  await db.runAsync(
    'UPDATE user_stickers SET server_id = ?, image_url = ? WHERE id = ?',
    serverId,
    imageUrl,
    localId,
  );
}

/**
 * Look up a local sticker row by its server PK. Used by syncRemoteStickers
 * to decide whether to insert a fresh row or skip an entry that's already
 * known locally.
 */
export async function findUserStickerByServerId(
  serverId: string,
): Promise<UserSticker | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(
    `SELECT id, asset_hash, asset_ext, created_at, server_id, image_url
     FROM user_stickers WHERE server_id = ? LIMIT 1`,
    serverId,
  );
  return row ? rowToSticker(row) : null;
}

/**
 * Insert a remote-only sticker row: server_id + image_url are filled,
 * asset_hash is NULL until the bytes are first ingested. The rail
 * renders from image_url in the interim.
 *
 * `ext` is derived from the URL by the caller (syncRemoteStickers).
 */
export async function insertRemoteOnlyUserSticker(args: {
  serverId: string;
  imageUrl: string;
  ext: string;
  createdAtMs: number;
}): Promise<void> {
  const db = await getDb();
  const id = makeId();
  console.log(
    `${TAG} insertRemoteOnly id=${id} serverId=${args.serverId} ext=${args.ext}`,
  );
  await db.runAsync(
    `INSERT INTO user_stickers (id, asset_hash, asset_ext, created_at, server_id, image_url)
     VALUES (?, NULL, ?, ?, ?, ?)`,
    id,
    args.ext,
    args.createdAtMs,
    args.serverId,
    args.imageUrl,
  );
}

/**
 * Promote a remote-only row to a fully-ingested one once the bytes
 * have been downloaded into the AssetStore. Writes asset_hash and
 * (re)pins the per-sticker asset_refs owner, mirroring addUserSticker.
 */
export async function attachIngestedBytesToUserSticker(args: {
  localId: string;
  hash: string;
  ext: string;
}): Promise<void> {
  const db = await getDb();
  console.log(
    `${TAG} attachIngestedBytes localId=${args.localId} hash=${args.hash.slice(0, 8)} ext=${args.ext}`,
  );
  await db.runAsync(
    'UPDATE user_stickers SET asset_hash = ?, asset_ext = ? WHERE id = ?',
    args.hash,
    args.ext,
    args.localId,
  );
  await db.runAsync(
    'INSERT OR IGNORE INTO asset_refs (hash, owner) VALUES (?, ?)',
    args.hash,
    ownerForSticker(args.localId),
  );
}

/**
 * Drop a sticker by id. The asset itself stays alive until no other
 * pin references its hash; gcAssets handles the eventual cleanup.
 */
export async function deleteUserSticker(id: string): Promise<void> {
  const db = await getDb();
  console.log(`${TAG} deleteUserSticker id=${id}`);
  await db.runAsync('DELETE FROM user_stickers WHERE id = ?', id);
  await unpinOwner(ownerForSticker(id));
}
