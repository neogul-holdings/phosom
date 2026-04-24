// Single SQLite database for bookmarks, captured photos, and the preset
// index. Tables are created on first access; there is no migration path —
// the app is pre-release and storage is wiped between builds.

import * as SQLite from 'expo-sqlite';

const DB_NAME = 'phosom.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initialize(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS bookmarks (
      key TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL,
      preset_id TEXT,
      preset_path TEXT,
      added_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bookmarks_added_at ON bookmarks(added_at DESC);

    CREATE TABLE IF NOT EXISTS captured_photos (
      id TEXT PRIMARY KEY NOT NULL,
      uri TEXT NOT NULL,
      preset_id TEXT,
      preset_name TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_captured_photos_created_at ON captured_photos(created_at DESC);

    CREATE TABLE IF NOT EXISTS preset_index (
      preset_path TEXT PRIMARY KEY NOT NULL,
      preset_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      author TEXT,
      thumbnail_uri TEXT,
      updated_at INTEGER NOT NULL,
      indexed_at INTEGER NOT NULL
    );
  `);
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
