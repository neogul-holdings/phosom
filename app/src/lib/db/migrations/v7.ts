// v6 → v7 — Drop local `bookmarks` table + extend `user_stickers` with
// server-link columns.
//
// Two unrelated DDL moves are folded into one version because neither
// has shipped to production yet (v1.1.1 was the last released build at
// schema v6). Collapsing avoids a v8 that would only carry the sticker
// columns and keeps the migration tail short for users who skip
// versions.
//
// (a) Bookmarks drop — the app used to maintain a local SQLite
//     `bookmarks` table (preset_id + kind + added_at) as a "save for
//     later" feature separate from the server's like API. The main
//     server's `/api/v1/frames/{id}/likes` is functionally a bookmark —
//     per-user, server-side, survives device changes — so the two were
//     consolidated onto the server like model. This step removes the
//     now-orphaned local table along with its index.
//
// (b) user_stickers server-link — adds `server_id` (the backend's asset
//     Long PK) and `image_url` (CDN URL of the published sticker
//     bytes). Both NULL on existing rows = "this sticker was never
//     published to the server". `publishSticker` will write these back
//     after a successful POST /assets, and a follow-up `syncRemoteStickers`
//     pass can rehydrate the table after a reinstall by paging
//     /users/me/assets and upserting rows. NULL `server_id` means the
//     sticker is local-only; NULL `asset_hash` (post-sync) means the
//     bytes haven't been downloaded yet — the tile renders from
//     `image_url` and ingests on first canvas drop.
//
// Idempotent — both ALTER attempts swallow "duplicate column name" so
// a partial-apply on a previous run doesn't block the rest of the step.
//
// ISOLATION: per the runner's rule, no app-module imports.

import type { MigrationStep } from './runner';

export const v7: MigrationStep = async (db) => {
  // (a) Drop bookmarks
  await db.runAsync('DROP INDEX IF EXISTS idx_bookmarks_added_at');
  await db.runAsync('DROP TABLE IF EXISTS bookmarks');

  // (b) Extend user_stickers
  for (const sql of [
    `ALTER TABLE user_stickers ADD COLUMN server_id TEXT`,
    `ALTER TABLE user_stickers ADD COLUMN image_url TEXT`,
  ]) {
    try {
      await db.runAsync(sql);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!/duplicate column name/i.test(message)) {
        throw err;
      }
    }
  }
  await db.runAsync(
    `CREATE INDEX IF NOT EXISTS idx_user_stickers_server_id ON user_stickers(server_id)`,
  );
};
