// Migration runner — versioned, transactional, isolated.
//
// Each migration step transforms a database from version N-1 to N. The
// runner reads PRAGMA user_version, applies every pending step in order
// inside its own transaction, and stamps the new version on success.
//
// ISOLATION RULE: code under db/migrations/** must NOT import from app
// modules (operations, assetSource, AssetStore, bookmarks, …). Each
// migration is a frozen-in-time transformation; pulling in app code
// would silently couple it to the *current* schema and types, which is
// exactly the trap migrations exist to avoid. Old schema shapes,
// constant snapshots, and parsing helpers needed by a step live in
// db/migrations/legacy/.

import type * as SQLite from 'expo-sqlite';

import { MIGRATIONS, SCHEMA_VERSION } from './index';

export type MigrationStep = (db: SQLite.SQLiteDatabase) => Promise<void>;

async function readUserVersion(db: SQLite.SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

async function writeUserVersion(db: SQLite.SQLiteDatabase, version: number): Promise<void> {
  // PRAGMA user_version doesn't accept bound params, so the value is
  // interpolated. Always pass an integer constant from MIGRATIONS keys.
  await db.execAsync(`PRAGMA user_version = ${version}`);
}

/**
 * Apply every pending migration step up to {@link SCHEMA_VERSION}.
 *
 * Each step runs in its own transaction so a failed step rolls back
 * and the database stays at the previous version. The runner re-throws
 * the first failure — caller decides between retry, fallback wipe, or
 * user-facing error.
 */
export async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  const current = await readUserVersion(db);
  for (let v = current + 1; v <= SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) {
      throw new Error(`runMigrations: missing step for version ${v}`);
    }
    await db.withTransactionAsync(async () => {
      await step(db);
      await writeUserVersion(db, v);
    });
  }
}
