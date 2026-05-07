// Bookmarks — user-saved frame shortcuts. A bookmark targets a preset
// by its identifier, with a discriminator that says where the preset
// lives:
//   - 'bundled' — id listed in bundledPresets.ts (ships in the apk)
//   - 'server'  — id served by the backend
//   - 'local'   — id of an on-disk preset under PRESETS_DIR (lives in
//                 preset_index)
//
// The kind lets consumers route to the right loader without having to
// re-run existence checks against the bundled set or the server.

import { getDb } from './db';

export type BookmarkKind = 'bundled' | 'server' | 'local';

export type BookmarkRecord = {
  presetId: string;
  kind: BookmarkKind;
  addedAt: number;
};

type Row = {
  preset_id: string;
  kind: string;
  added_at: number;
};

function rowToRecord(row: Row): BookmarkRecord | null {
  if (row.kind !== 'bundled' && row.kind !== 'server' && row.kind !== 'local') {
    return null;
  }
  return { presetId: row.preset_id, kind: row.kind, addedAt: row.added_at };
}

/** Return all bookmarks sorted newest-first. */
export async function listBookmarks(): Promise<BookmarkRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT preset_id, kind, added_at FROM bookmarks ORDER BY added_at DESC',
  );
  return rows
    .map(rowToRecord)
    .filter((r): r is BookmarkRecord => !!r);
}

export async function isBookmarked(presetId: string): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM bookmarks WHERE preset_id = ?',
    presetId,
  );
  return (row?.c ?? 0) > 0;
}

/** Add a bookmark if missing. Returns true when a new bookmark was added. */
export async function addBookmark(
  presetId: string,
  kind: BookmarkKind,
): Promise<boolean> {
  const db = await getDb();
  const result = await db.runAsync(
    'INSERT OR IGNORE INTO bookmarks (preset_id, kind, added_at) VALUES (?, ?, ?)',
    presetId,
    kind,
    Date.now(),
  );
  return result.changes > 0;
}

export async function removeBookmark(presetId: string): Promise<boolean> {
  const db = await getDb();
  const result = await db.runAsync(
    'DELETE FROM bookmarks WHERE preset_id = ?',
    presetId,
  );
  return result.changes > 0;
}

/** Flip bookmarked state. Returns the new state (true = bookmarked). */
export async function toggleBookmark(
  presetId: string,
  kind: BookmarkKind,
): Promise<boolean> {
  if (await isBookmarked(presetId)) {
    await removeBookmark(presetId);
    return false;
  }
  await addBookmark(presetId, kind);
  return true;
}
