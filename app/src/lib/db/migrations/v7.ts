// v6 → v7 — Drop the local `bookmarks` table.
//
// Background: the app used to maintain a local SQLite `bookmarks` table
// (preset_id + kind + added_at) as a "save for later" feature separate
// from the server's like API. The main server's `/api/v1/frames/{id}/likes`
// is functionally a bookmark — it's per-user, server-side, and survives
// device changes — so the two were consolidated onto the server like
// model. This migration removes the now-orphaned local table along with
// its index so subsequent schema introspections don't show stale state.
//
// Idempotent: DROP IF EXISTS resolves cleanly on installs that already
// had the table removed (e.g. via a manual sqlite shell). The runner
// still bumps user_version to 7 on success.
//
// ISOLATION: per the runner's rule, no app-module imports.

import type { MigrationStep } from './runner';

export const v7: MigrationStep = async (db) => {
  await db.runAsync('DROP INDEX IF EXISTS idx_bookmarks_added_at');
  await db.runAsync('DROP TABLE IF EXISTS bookmarks');
};
