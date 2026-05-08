// v4 → v5 — Wipe stale server bookmarks for the main-server cutover.
//
// Background: bookmarks(preset_id) used to hold the legacy test server's
// frame UUID for kind='server' rows. The main-server migration changes
// the canonical client-side identifier for server frames to the Spring
// shareId UUID — a different value space — so any pre-cutover server
// bookmark points at a frame that no longer exists from the new
// server's perspective. Bundled and local-kind bookmarks are unaffected
// (their identifiers are app-local).
//
// Idempotency: a re-run on a freshly-migrated DB is a no-op DELETE.
//
// ISOLATION: per the runner's ISOLATION RULE, this step does not import
// the live bookmarks module — the SQL talks to the table directly so a
// future schema rename in app code can't change history.

import type { MigrationStep } from './runner';

export const v5: MigrationStep = async (db) => {
  await db.runAsync(`DELETE FROM bookmarks WHERE kind = 'server'`);
};
