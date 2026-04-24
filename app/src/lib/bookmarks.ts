// Bookmarks — user-saved frame shortcuts. A bookmark points to either a
// bundled preset (by id, as listed in bundledPresets.ts) or a local
// .frame.preset file (by path). Persisted in SQLite (see db.ts).

import { getDb } from './db';

export type BookmarkRecord =
  | { kind: 'bundled'; presetId: string; addedAt: number }
  | { kind: 'local'; presetPath: string; addedAt: number };

/** Stable key used to compare and dedupe bookmarks. */
export function bookmarkKey(b: BookmarkRecord): string {
  return b.kind === 'bundled' ? `id:${b.presetId}` : `path:${b.presetPath}`;
}

function keyFromTarget(target: { presetId?: string; presetPath?: string }): string | null {
  if (target.presetId) return `id:${target.presetId}`;
  if (target.presetPath) return `path:${target.presetPath}`;
  return null;
}

type Row = {
  key: string;
  kind: string;
  preset_id: string | null;
  preset_path: string | null;
  added_at: number;
};

function rowToRecord(row: Row): BookmarkRecord {
  return row.kind === 'bundled'
    ? { kind: 'bundled', presetId: row.preset_id!, addedAt: row.added_at }
    : { kind: 'local', presetPath: row.preset_path!, addedAt: row.added_at };
}

/** Return all bookmarks sorted newest-first. */
export async function listBookmarks(): Promise<BookmarkRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT key, kind, preset_id, preset_path, added_at FROM bookmarks ORDER BY added_at DESC',
  );
  return rows.map(rowToRecord);
}

export async function isBookmarked(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const key = keyFromTarget(target);
  if (!key) return false;
  const db = await getDb();
  const row = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM bookmarks WHERE key = ?',
    key,
  );
  return (row?.c ?? 0) > 0;
}

/** Add a bookmark if missing. Returns true when a new bookmark was added. */
export async function addBookmark(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const key = keyFromTarget(target);
  if (!key) return false;
  const db = await getDb();
  const result = await db.runAsync(
    'INSERT OR IGNORE INTO bookmarks (key, kind, preset_id, preset_path, added_at) VALUES (?, ?, ?, ?, ?)',
    key,
    target.presetId ? 'bundled' : 'local',
    target.presetId ?? null,
    target.presetPath ?? null,
    Date.now(),
  );
  return result.changes > 0;
}

export async function removeBookmark(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const key = keyFromTarget(target);
  if (!key) return false;
  const db = await getDb();
  const result = await db.runAsync('DELETE FROM bookmarks WHERE key = ?', key);
  return result.changes > 0;
}

/** Flip bookmarked state. Returns the new state (true = bookmarked). */
export async function toggleBookmark(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  if (await isBookmarked(target)) {
    await removeBookmark(target);
    return false;
  }
  await addBookmark(target);
  return true;
}
