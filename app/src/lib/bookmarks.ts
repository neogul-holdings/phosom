// Bookmarks — user-saved frame shortcuts. A bookmark points to either a
// bundled preset (by id, as listed in bundledPresets.ts) or a local
// .frame.preset file (by path). Persisted as a single JSON array in
// AsyncStorage under BOOKMARKS_KEY.

import AsyncStorage from '@react-native-async-storage/async-storage';

const BOOKMARKS_KEY = '@phosom/bookmarks/v1';

export type BookmarkRecord =
  | { kind: 'bundled'; presetId: string; addedAt: number }
  | { kind: 'local'; presetPath: string; addedAt: number };

/** Stable key used to compare and dedupe bookmarks. */
export function bookmarkKey(b: BookmarkRecord): string {
  return b.kind === 'bundled' ? `id:${b.presetId}` : `path:${b.presetPath}`;
}

async function read(): Promise<BookmarkRecord[]> {
  const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function write(records: BookmarkRecord[]): Promise<void> {
  await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(records));
}

/** Return all bookmarks sorted newest-first. */
export async function listBookmarks(): Promise<BookmarkRecord[]> {
  const records = await read();
  return [...records].sort((a, b) => b.addedAt - a.addedAt);
}

export async function isBookmarked(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const records = await read();
  const key = target.presetId ? `id:${target.presetId}` : target.presetPath ? `path:${target.presetPath}` : null;
  if (!key) return false;
  return records.some((r) => bookmarkKey(r) === key);
}

/** Add a bookmark if missing. Returns true when a new bookmark was added. */
export async function addBookmark(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const records = await read();
  const record: BookmarkRecord | null = target.presetId
    ? { kind: 'bundled', presetId: target.presetId, addedAt: Date.now() }
    : target.presetPath
      ? { kind: 'local', presetPath: target.presetPath, addedAt: Date.now() }
      : null;
  if (!record) return false;
  const key = bookmarkKey(record);
  if (records.some((r) => bookmarkKey(r) === key)) return false;
  await write([record, ...records]);
  return true;
}

export async function removeBookmark(target: { presetId?: string; presetPath?: string }): Promise<boolean> {
  const records = await read();
  const key = target.presetId ? `id:${target.presetId}` : target.presetPath ? `path:${target.presetPath}` : null;
  if (!key) return false;
  const next = records.filter((r) => bookmarkKey(r) !== key);
  if (next.length === records.length) return false;
  await write(next);
  return true;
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
