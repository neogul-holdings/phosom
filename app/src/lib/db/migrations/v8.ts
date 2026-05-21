// v7 → v8 — Relax user_stickers.asset_hash NOT NULL.
//
// v2 originally created user_stickers with `asset_hash TEXT NOT NULL`
// because back then every row corresponded to bytes the user had just
// ingested. v7 added server_id + image_url for the rehydrate-from-
// server flow with the design intent — explicit in UserStickerStore's
// header comment — that an asset_hash of NULL is a valid state for
// "row knows where to fetch the bytes (image_url) but hasn't ingested
// them yet". The canonical schema.ts already reflects this design and
// declares asset_hash without NOT NULL, so fresh installs are correct.
// But devices migrated up through v2 still carry the old constraint
// from the original CREATE statement and every syncRemoteStickers pass
// fails with:
//
//   NOT NULL constraint failed: user_stickers.asset_hash
//
// (Surfaced in MR !272's per-item try/catch — the underlying SQLite
// error reaches the JS layer wrapped as a NativeStatement.finalizeAsync
// rejection.)
//
// SQLite has no DROP CONSTRAINT, so we apply the standard 12-step
// recreate ritual: build the table again with the relaxed shape, copy
// rows over, drop the old table, rename the new one. No other table
// FKs into user_stickers (checked at the schema level), so the DROP
// doesn't cascade into anything else. asset_refs's FK points at
// assets(hash), not user_stickers. Every existing row has a non-NULL
// asset_hash (NOT NULL forbade NULL until now), so the INSERT-SELECT's
// per-row FK check (asset_hash → assets(hash)) holds for the copy.
//
// ISOLATION: per the runner's rule, no app-module imports.

import type { MigrationStep } from './runner';

export const v8: MigrationStep = async (db) => {
  await db.execAsync(`
    CREATE TABLE user_stickers_new (
      id TEXT PRIMARY KEY NOT NULL,
      asset_hash TEXT REFERENCES assets(hash) ON DELETE CASCADE,
      asset_ext TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      server_id TEXT,
      image_url TEXT
    );

    INSERT INTO user_stickers_new (id, asset_hash, asset_ext, created_at, server_id, image_url)
      SELECT id, asset_hash, asset_ext, created_at, server_id, image_url FROM user_stickers;

    DROP TABLE user_stickers;
    ALTER TABLE user_stickers_new RENAME TO user_stickers;

    CREATE INDEX idx_user_stickers_created_at ON user_stickers(created_at DESC);
    CREATE INDEX idx_user_stickers_hash ON user_stickers(asset_hash);
    CREATE INDEX idx_user_stickers_server_id ON user_stickers(server_id);
  `);
};
