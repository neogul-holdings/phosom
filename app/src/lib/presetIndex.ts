// Preset index — a SQLite cache of metadata for every .frame.preset in
// PRESETS_DIR. Listing presets for the UI used to mean unzipping every
// archive; the index lets mypage load in a single indexed query.
//
// The index is eventually-consistent with the filesystem: packPreset,
// importPreset, and deletePreset keep it in sync, and reconcileIndex()
// heals divergences (e.g. files that appeared without going through our
// API, or rows whose files have been deleted out-of-band).
//
// preset_id is the canonical identifier. The on-disk archive lives at
// presetPathOf(id); thumbnail extracts live at deterministic cache
// paths and are reproduced on demand. The DB stores neither path.

import { File } from 'expo-file-system';

import { Preset } from './operations';
import { getDb } from './db';
import { presetPathOf } from './paths';
import { LoadedPreset, listPresets, loadPreset, writeThumbnailToCache } from './preset';

export type PresetIndexEntry = {
  presetId: string;
  name: string;
  description?: string;
  author?: string;
  updatedAt: number;
};

type Row = {
  preset_id: string;
  name: string;
  description: string | null;
  author: string | null;
  updated_at: number;
};

function rowToEntry(row: Row): PresetIndexEntry {
  return {
    presetId: row.preset_id,
    name: row.name,
    description: row.description ?? undefined,
    author: row.author ?? undefined,
    updatedAt: row.updated_at,
  };
}

/** Insert or replace the index row for a preset, using a freshly loaded copy. */
export async function indexPreset(presetId: string, loaded?: LoadedPreset): Promise<void> {
  const l = loaded ?? (await loadPreset(presetPathOf(presetId)));
  await writeIndexRow(l.preset);
}

/**
 * Light variant of {@link indexPreset} for callers that already hold the
 * decoded preset and (optionally) the thumbnail bytes. Skips re-opening
 * the zip and extracting every asset — only the thumbnail is written so
 * the mypage grid can render it.
 */
export async function indexPresetMeta(
  preset: Preset,
  thumbnailBytes?: Uint8Array,
): Promise<void> {
  if (thumbnailBytes && preset.meta.thumbnail) {
    writeThumbnailToCache(preset.meta.id, preset.meta.thumbnail, thumbnailBytes);
  }
  await writeIndexRow(preset);
}

async function writeIndexRow(preset: Preset): Promise<void> {
  const meta = preset.meta;
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO preset_index
       (preset_id, name, description, author, updated_at, indexed_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    meta.id,
    meta.name,
    meta.description ?? null,
    meta.author ?? null,
    meta.updatedAt ?? Date.now(),
    Date.now(),
  );
}

export async function removeIndexEntry(presetId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM preset_index WHERE preset_id = ?', presetId);
}

/** Return all indexed presets, newest `updated_at` first. */
export async function listIndexedPresets(): Promise<PresetIndexEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT preset_id, name, description, author, updated_at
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
  const presetIds = paths.map((p) => idFromPath(p)).filter((id): id is string => !!id);
  const idSet = new Set(presetIds);

  const db = await getDb();
  const existing = await db.getAllAsync<{ preset_id: string }>(
    'SELECT preset_id FROM preset_index',
  );
  const indexed = new Set(existing.map((r) => r.preset_id));

  // Drop orphaned rows.
  for (const r of existing) {
    if (idSet.has(r.preset_id)) continue;
    // Verify the archive really is gone — listPresets reads the dir.
    if (new File(presetPathOf(r.preset_id)).exists) continue;
    await db.runAsync('DELETE FROM preset_index WHERE preset_id = ?', r.preset_id);
  }

  // Add missing rows.
  const missing = presetIds.filter((id) => !indexed.has(id));
  await Promise.allSettled(missing.map((id) => indexPreset(id)));

  return listIndexedPresets();
}

const FRAME_PRESET_SUFFIX = '.frame.preset';

function idFromPath(presetPath: string): string | null {
  const idx = presetPath.lastIndexOf('/');
  const filename = idx >= 0 ? presetPath.slice(idx + 1) : presetPath;
  if (!filename.endsWith(FRAME_PRESET_SUFFIX)) return null;
  const id = filename.slice(0, filename.length - FRAME_PRESET_SUFFIX.length);
  return id || null;
}
