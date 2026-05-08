// v5 → v6 — Cloud-backup linkage on captured_photos.
//
// Adds three columns:
//   - server_id        : nullable TEXT, the main server's photo PK
//                         (populated after a successful POST /photos)
//   - image_url        : nullable TEXT, CDN URL of the backed-up composite
//   - server_frame_id  : nullable TEXT, the server frame's Long PK
//                         (stamped at capture time when the user
//                         entered the camera from a server frame).
//                         Lets the manual-retry button on the photo
//                         preview screen know which frame to associate
//                         on POST /photos without an extra getFrame()
//                         round-trip.
//
// All default to NULL on existing rows (= "not yet backed up" and "no
// server frame association"). Server-only photos pulled in by the
// gallery sync write a row with filename = '' so the rendering layer
// keys off image_url instead of the local file URI.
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
    `ALTER TABLE captured_photos ADD COLUMN server_frame_id TEXT`,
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
