// v1 → v2 — Asset layer cleanup.
//
// Schema changes:
//   - assets:        DROP path column (path is computable from hash + ext)
//   - asset_refs:    preset_path → owner; FK on hash, ON DELETE CASCADE
//                    + index renamed
//   - user_stickers: asset_ref TEXT → asset_hash + asset_ext columns;
//                    FK on asset_hash, ON DELETE CASCADE
//                    + new index on asset_hash
//
// Data translation:
//   - asset_refs.preset_path absolute paths under presets/ → 'preset:<id>'
//   - asset_refs.preset_path absolute paths under drafts/  → 'draft:<id>'
//   - asset_refs row with preset_path='sticker:user'        → expanded to
//     one row per matching sticker, owner='sticker:<sticker_id>'
//   - user_stickers.asset_ref string → asset_hash + asset_ext columns
//
// Idempotency: skipped wholesale when the v1 marker column ('preset_path'
// on asset_refs) is absent — fresh installs hit schema.ts directly and
// land on v2 shape, with no data to translate.

import type * as SQLite from 'expo-sqlite';

import {
  type V1AssetRefsRow,
  type V1AssetsRow,
  type V1UserStickersRow,
  V1_STICKER_OWNER_SENTINEL,
  parseV1AssetRef,
  parseV1OwnerFromPath,
} from './legacy/v1';
import type { MigrationStep } from './runner';

async function isV1Shape(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM pragma_table_info('asset_refs') WHERE name = 'preset_path'",
  );
  return !!row;
}

export const v2: MigrationStep = async (db) => {
  if (!(await isV1Shape(db))) {
    // Fresh install or a database that already advanced past v1 by some
    // other route. Nothing to migrate.
    return;
  }

  // Pull every v1 row into memory before touching the schema. The
  // tables we're about to drop hold the only copy of these values, so
  // the whole migration must commit-or-rollback atomically — which the
  // runner's surrounding transaction guarantees.
  const oldAssets = await db.getAllAsync<V1AssetsRow>(
    'SELECT hash, ext, byte_length, created_at FROM assets',
  );
  const oldAssetRefs = await db.getAllAsync<V1AssetRefsRow>(
    'SELECT hash, preset_path FROM asset_refs',
  );
  const oldStickers = await db.getAllAsync<V1UserStickersRow>(
    'SELECT id, asset_ref, created_at FROM user_stickers',
  );

  // Drop v1 schema. Indexes go with their tables.
  await db.execAsync(`
    DROP INDEX IF EXISTS idx_user_stickers_created_at;
    DROP INDEX IF EXISTS idx_asset_refs_preset;
    DROP TABLE IF EXISTS user_stickers;
    DROP TABLE IF EXISTS asset_refs;
    DROP TABLE IF EXISTS assets;
  `);

  // Create v2 schema. Mirrors schema.ts exactly — keep them in sync.
  await db.execAsync(`
    CREATE TABLE assets (
      hash TEXT PRIMARY KEY NOT NULL,
      ext TEXT NOT NULL,
      byte_length INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE asset_refs (
      hash TEXT NOT NULL REFERENCES assets(hash) ON DELETE CASCADE,
      owner TEXT NOT NULL,
      PRIMARY KEY (hash, owner)
    );
    CREATE INDEX idx_asset_refs_owner ON asset_refs(owner);

    CREATE TABLE user_stickers (
      id TEXT PRIMARY KEY NOT NULL,
      asset_hash TEXT NOT NULL REFERENCES assets(hash) ON DELETE CASCADE,
      asset_ext TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX idx_user_stickers_created_at ON user_stickers(created_at DESC);
    CREATE INDEX idx_user_stickers_hash ON user_stickers(asset_hash);
  `);

  // Re-populate assets first; everything downstream FKs against this.
  for (const a of oldAssets) {
    await db.runAsync(
      'INSERT INTO assets (hash, ext, byte_length, created_at) VALUES (?, ?, ?, ?)',
      a.hash,
      a.ext,
      a.byte_length,
      a.created_at,
    );
  }
  const knownHashes = new Set(oldAssets.map((a) => a.hash));

  // Re-populate user_stickers, splitting the asset_ref string. Track
  // each sticker's hash so the v1 'sticker:user' sentinel below can be
  // expanded into per-sticker owner rows.
  const stickerHashById = new Map<string, string>();
  for (const s of oldStickers) {
    const parsed = parseV1AssetRef(s.asset_ref);
    if (!parsed) continue;
    if (!knownHashes.has(parsed.hash)) continue;
    await db.runAsync(
      'INSERT INTO user_stickers (id, asset_hash, asset_ext, created_at) VALUES (?, ?, ?, ?)',
      s.id,
      parsed.hash,
      parsed.ext,
      s.created_at,
    );
    stickerHashById.set(s.id, parsed.hash);
  }

  // Re-populate asset_refs. Translate preset_path → owner; expand the
  // legacy 'sticker:user' sentinel into per-sticker owner rows.
  const seen = new Set<string>();
  const insertRef = async (hash: string, owner: string) => {
    const key = `${hash}|${owner}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!knownHashes.has(hash)) return;
    await db.runAsync(
      'INSERT INTO asset_refs (hash, owner) VALUES (?, ?)',
      hash,
      owner,
    );
  };

  for (const r of oldAssetRefs) {
    if (r.preset_path === V1_STICKER_OWNER_SENTINEL) {
      // Each sticker gets its own pin in v2.
      for (const [id, hash] of stickerHashById) {
        if (hash !== r.hash) continue;
        await insertRef(r.hash, `sticker:${id}`);
      }
      continue;
    }
    const owner = parseV1OwnerFromPath(r.preset_path);
    if (!owner) continue;
    await insertRef(r.hash, owner);
  }
};
