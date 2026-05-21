// Single SQLite database for captured photos, the preset index, the
// asset store, drafts, and user stickers. This module is the only
// public entry
// point — callers import { getDb } from '@/lib/db' and never reach
// into ./schema or ./migrations directly.
//
// On first access we open the database, set per-connection PRAGMAs,
// and bring the schema to {@link SCHEMA_VERSION}:
//   - Fresh databases get the canonical CREATE TABLE statements from
//     schema.ts in a single pass and are stamped to SCHEMA_VERSION.
//   - Existing databases (any user-table present) are routed through
//     the migration runner, which transforms them step-by-step up to
//     the current version.
//
// The split exists because schema.ts always reflects the LATEST
// shape — running it first on an old database can land statements
// like `CREATE INDEX … ON asset_refs(owner)` against a v0/v1 table
// that doesn't have that column yet.

import * as SQLite from 'expo-sqlite';

import { runMigrations } from './migrations/runner';
import { SCHEMA_VERSION } from './migrations';
import { SCHEMA_SQL } from './schema';

const DB_NAME = 'phosom.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function isFreshDatabase(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
  );
  return !row;
}

async function initialize(db: SQLite.SQLiteDatabase): Promise<void> {
  // foreign_keys is per-connection; enable before any DDL/DML so
  // every schema with FK declarations is enforced from the first
  // statement. WAL persists across opens but resetting it is harmless.
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  if (await isFreshDatabase(db)) {
    // Brand-new install: lay down the latest canonical schema in one
    // pass and stamp the version so future opens take the migration
    // path. Migrations themselves are not run here — they are for
    // transforming pre-existing data.
    console.log(`[phosom:db] fresh install — applying schema v${SCHEMA_VERSION}`);
    await db.execAsync(SCHEMA_SQL);
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    return;
  }

  // Existing install: hand off to the runner, which applies every
  // pending step (v_(N-1) → v_N) inside its own transaction.
  const before = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const fromVersion = before?.user_version ?? 0;
  if (fromVersion < SCHEMA_VERSION) {
    console.log(`[phosom:db] migrating v${fromVersion} → v${SCHEMA_VERSION}`);
  }
  await runMigrations(db);
  if (fromVersion < SCHEMA_VERSION) {
    console.log(`[phosom:db] migration complete v${SCHEMA_VERSION}`);
  }
}

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initialize(db);
      return db;
    })();
  }
  return dbPromise;
}
