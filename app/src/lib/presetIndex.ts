// Preset index — a SQLite cache of metadata for every .frame.preset in
// PRESETS_DIR. Listing presets for the UI used to mean unzipping every
// archive; the index lets mypage load in a single indexed query.
//
// The index is eventually-consistent with the filesystem: packPreset,
// importPreset, and deletePreset keep it in sync, and reconcileIndex()
// heals divergences (e.g. files that appeared without going through our
// API, or rows whose files have been deleted out-of-band).

import { Preset } from './operations';
import { getDb } from './db';
import { LoadedPreset, listPresets, loadPreset, writeThumbnailToCache } from './preset';

export type PresetIndexEntry = {
  presetPath: string;
  presetId: string;
  name: string;
  description?: string;
  author?: string;
  thumbnailUri?: string;
  updatedAt: number;
};

type Row = {
  preset_path: string;
  preset_id: string;
  name: string;
  description: string | null;
  author: string | null;
  thumbnail_uri: string | null;
  updated_at: number;
};

function rowToEntry(row: Row): PresetIndexEntry {
  return {
    presetPath: row.preset_path,
    presetId: row.preset_id,
    name: row.name,
    description: row.description ?? undefined,
    author: row.author ?? undefined,
    thumbnailUri: row.thumbnail_uri ?? undefined,
    updatedAt: row.updated_at,
  };
}

/** Insert or replace the index row for a preset, using a freshly loaded copy. */
export async function indexPreset(presetPath: string, loaded?: LoadedPreset): Promise<void> {
  const l = loaded ?? (await loadPreset(presetPath));
  await writeIndexRow(presetPath, l.preset, l.thumbnailUri);
}

/**
 * Light variant of {@link indexPreset} for callers that already hold the
 * decoded preset and (optionally) the thumbnail bytes. Skips re-opening
 * the zip and extracting every asset — only the thumbnail is written so
 * the mypage grid can render it.
 */
export async function indexPresetMeta(
  presetPath: string,
  preset: Preset,
  thumbnailBytes?: Uint8Array,
): Promise<void> {
  let thumbnailUri: string | undefined;
  if (thumbnailBytes && preset.meta.thumbnail) {
    thumbnailUri = writeThumbnailToCache(preset.meta.id, preset.meta.thumbnail, thumbnailBytes);
  }
  await writeIndexRow(presetPath, preset, thumbnailUri);
}

async function writeIndexRow(
  presetPath: string,
  preset: Preset,
  thumbnailUri: string | undefined,
): Promise<void> {
  const meta = preset.meta;
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO preset_index
       (preset_path, preset_id, name, description, author, thumbnail_uri, updated_at, indexed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    presetPath,
    meta.id,
    meta.name,
    meta.description ?? null,
    meta.author ?? null,
    thumbnailUri ?? null,
    meta.updatedAt ?? Date.now(),
    Date.now(),
  );
}

export async function removeIndexEntry(presetPath: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM preset_index WHERE preset_path = ?', presetPath);
}

/** Return all indexed presets, newest `updated_at` first. */
export async function listIndexedPresets(): Promise<PresetIndexEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT preset_path, preset_id, name, description, author, thumbnail_uri, updated_at
     FROM preset_index
     ORDER BY updated_at DESC`,
  );
  return rows.map(rowToEntry);
}

/**
 * Sync the index with PRESETS_DIR: add rows for preset files that aren't
 * indexed yet, and drop rows whose files no longer exist. Returns the fresh
 * list sorted newest-first.
 */
export async function reconcileIndex(): Promise<PresetIndexEntry[]> {
  const paths = await listPresets();
  const pathSet = new Set(paths);

  const db = await getDb();
  const existing = await db.getAllAsync<{ preset_path: string }>(
    'SELECT preset_path FROM preset_index',
  );
  const indexed = new Set(existing.map((r) => r.preset_path));

  // Drop orphaned rows.
  const orphaned = existing.filter((r) => !pathSet.has(r.preset_path));
  for (const r of orphaned) {
    await db.runAsync('DELETE FROM preset_index WHERE preset_path = ?', r.preset_path);
  }

  // Add missing rows.
  const missing = paths.filter((p) => !indexed.has(p));
  await Promise.allSettled(missing.map((p) => indexPreset(p)));

  return listIndexedPresets();
}

