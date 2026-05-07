// Single SQLite database for bookmarks, captured photos, the preset
// index, and the asset store. This module is the only public entry
// point — callers import { getDb } from '@/lib/db' and never reach
// into ./schema or ./migrations directly.
//
// On first access we open the database, set per-connection PRAGMAs,
// ensure the canonical schema exists, and run any pending migrations.
// Subsequent calls return the cached promise.

import * as SQLite from 'expo-sqlite';

import { runMigrations } from './migrations/runner';
import { SCHEMA_SQL } from './schema';

const DB_NAME = 'phosom.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initialize(db: SQLite.SQLiteDatabase): Promise<void> {
  // foreign_keys is per-connection; enable before any DDL/DML so
  // future schemas with FK declarations are enforced from the first
  // statement. WAL persists across opens but resetting it is harmless.
  await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  // Canonical CREATE TABLE IF NOT EXISTS. Fresh installs land on the
  // latest shape directly; existing installs no-op here and pick up
  // shape changes via runMigrations below.
  await db.execAsync(SCHEMA_SQL);
  await runMigrations(db);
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
