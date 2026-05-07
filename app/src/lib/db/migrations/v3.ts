// v2 → v3 — Identity clean cut.
//
// Schema changes:
//   - preset_index: PK preset_path → preset_id; thumbnail_uri column removed
//   - bookmarks:    key + preset_path columns removed; PK = preset_id;
//                   kind enum widened to {bundled, server, local} + CHECK
//   - captured_photos: uri TEXT column → filename TEXT
//
// Data translation:
//   - preset_index rows keyed off preset_path are re-keyed by preset_id
//     (preset_id was already a column in v2)
//   - thumbnail_uri values are dropped — the extract dir is regenerated
//     by writeThumbnailToCache on first use
//   - bookmarks 'local' rows: derive preset_id from preset_path
//   - bookmarks 'bundled' rows: classify by static snapshot of bundled IDs
//     into 'bundled' or 'server'
//   - captured_photos.uri → filename via basename extraction
//
// Idempotency: skipped wholesale when the v2 marker column ('preset_path'
// on preset_index) is absent — fresh installs hit schema.ts directly and
// land on v3 shape, with no data to translate.

import type * as SQLite from 'expo-sqlite';

import {
  type V2BookmarkRow,
  type V2CapturedPhotoRow,
  type V2PresetIndexRow,
  classifyV2Bookmark,
  filenameFromV2Uri,
} from './legacy/v2';
import type { MigrationStep } from './runner';

async function isV2Shape(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM pragma_table_info('preset_index') WHERE name = 'preset_path'",
  );
  return !!row;
}

export const v3: MigrationStep = async (db) => {
  if (!(await isV2Shape(db))) {
    return;
  }

  const oldPresetIndex = await db.getAllAsync<V2PresetIndexRow>(
    `SELECT preset_path, preset_id, name, description, author,
            thumbnail_uri, updated_at, indexed_at
       FROM preset_index`,
  );
  const oldBookmarks = await db.getAllAsync<V2BookmarkRow>(
    'SELECT key, kind, preset_id, preset_path, added_at FROM bookmarks',
  );
  const oldCapturedPhotos = await db.getAllAsync<V2CapturedPhotoRow>(
    'SELECT id, uri, preset_id, preset_name, created_at FROM captured_photos',
  );

  await db.execAsync(`
    DROP INDEX IF EXISTS idx_bookmarks_added_at;
    DROP INDEX IF EXISTS idx_captured_photos_created_at;
    DROP TABLE IF EXISTS bookmarks;
    DROP TABLE IF EXISTS captured_photos;
    DROP TABLE IF EXISTS preset_index;
  `);

  await db.execAsync(`
    CREATE TABLE bookmarks (
      preset_id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('bundled', 'server', 'local')),
      added_at INTEGER NOT NULL
    );
    CREATE INDEX idx_bookmarks_added_at ON bookmarks(added_at DESC);

    CREATE TABLE captured_photos (
      id TEXT PRIMARY KEY NOT NULL,
      filename TEXT NOT NULL,
      preset_id TEXT,
      preset_name TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX idx_captured_photos_created_at ON captured_photos(created_at DESC);

    CREATE TABLE preset_index (
      preset_id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      author TEXT,
      updated_at INTEGER NOT NULL,
      indexed_at INTEGER NOT NULL
    );
  `);

  // preset_index — drop the path PK and the thumbnail column.
  // preset_id was already a column in v2; promote it.
  for (const row of oldPresetIndex) {
    if (!row.preset_id) continue;
    await db.runAsync(
      `INSERT OR REPLACE INTO preset_index
        (preset_id, name, description, author, updated_at, indexed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      row.preset_id,
      row.name,
      row.description,
      row.author,
      row.updated_at,
      row.indexed_at,
    );
  }

  // bookmarks — translate kind, drop synthetic key.
  for (const row of oldBookmarks) {
    const classified = classifyV2Bookmark(row);
    if (!classified) continue;
    await db.runAsync(
      'INSERT OR IGNORE INTO bookmarks (preset_id, kind, added_at) VALUES (?, ?, ?)',
      classified.presetId,
      classified.kind,
      row.added_at,
    );
  }

  // captured_photos — uri → filename.
  for (const row of oldCapturedPhotos) {
    const filename = filenameFromV2Uri(row.uri);
    if (!filename) continue;
    await db.runAsync(
      `INSERT INTO captured_photos
        (id, filename, preset_id, preset_name, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      row.id,
      filename,
      row.preset_id,
      row.preset_name,
      row.created_at,
    );
  }
};
