// v5 → v6 — Cloud-backup linkage on captured_photos.
//
// Adds two columns:
//   - server_id : nullable TEXT, the main server's photo PK
//   - image_url : nullable TEXT, CDN URL of the backed-up composite
//
// Both default to NULL on existing rows (= "not yet backed up").
// Server-only photos pulled in by the gallery sync write a row with
// filename = '' so the rendering layer keys off image_url instead of
// the local file URI. (We use empty string rather than NULL because
// the existing column is NOT NULL and changing that on SQLite means
// rebuilding the table.)
//
// ISOLATION: per the runner's rule, no app-module imports.

import type { MigrationStep } from './runner';

export const v6: MigrationStep = async (db) => {
  // ALTER TABLE … ADD COLUMN is idempotent only via try/catch on
  // SQLite — there's no IF NOT EXISTS for ADD COLUMN. The migration
  // itself runs once per device (gated by user_version), so a guard
  // is not strictly needed; the catch is belt-and-suspenders for
  // partial-apply edge cases (transaction rollback after column add
  // is preserved, but if a later DDL in the same step fails we want
  // a re-run to succeed).
  for (const sql of [
    `ALTER TABLE captured_photos ADD COLUMN server_id TEXT`,
    `ALTER TABLE captured_photos ADD COLUMN image_url TEXT`,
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
    `CREATE INDEX IF NOT EXISTS idx_captured_photos_server_id ON captured_photos(server_id)`,
  );
};
