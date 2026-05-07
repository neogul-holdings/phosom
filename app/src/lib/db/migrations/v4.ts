// v3 → v4 — Drafts move from documentDirectory/drafts/index.json
// into a SQLite `drafts` table.
//
// Schema changes:
//   - drafts: new table (id PK, name, operation_count, created_at, updated_at)
//
// Data translation:
//   - Read every entry from the legacy index.json into the table.
//   - INSERT OR IGNORE so a re-run is safe.
//   - Delete the index.json file after import. The .frame.preset
//     archives under drafts/ stay; lib/drafts.ts derives their paths
//     from the id at runtime.
//
// Idempotency: skipped wholesale once the drafts table exists with
// rows, or once the legacy index.json is gone — fresh installs hit
// schema.ts directly and have neither side-car nor legacy rows.

import type * as SQLite from 'expo-sqlite';

import { readV3DraftIndex, deleteV3DraftIndex } from './legacy/v3';
import type { MigrationStep } from './runner';

async function tableExists(
  db: SQLite.SQLiteDatabase,
  name: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
    name,
  );
  return !!row;
}

export const v4: MigrationStep = async (db) => {
  // schema.ts has already run by the time the runner gets here, so the
  // drafts table exists. The migration's only job is to copy data from
  // the legacy index.json into it.
  if (!(await tableExists(db, 'drafts'))) {
    // Defensive: schema.ts somehow didn't run. Create the table here
    // so the migration is self-contained.
    await db.execAsync(`
      CREATE TABLE drafts (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        operation_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX idx_drafts_updated_at ON drafts(updated_at DESC);
    `);
  }

  const legacy = await readV3DraftIndex();
  for (const entry of legacy) {
    await db.runAsync(
      `INSERT OR IGNORE INTO drafts
        (id, name, operation_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      entry.id,
      entry.name,
      entry.operationCount,
      // index.json never recorded createdAt; fall back to updatedAt so
      // ordering at least works.
      entry.updatedAt,
      entry.updatedAt,
    );
  }
  deleteV3DraftIndex();
};
