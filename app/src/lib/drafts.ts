// Editor draft persistence.
//
// Saved automatically per-do during a new-frame edit so the user can
// crash-resume from the create tab. Each draft is a full
// .frame.preset zip stored under <documents>/drafts/, the same format
// as a published preset — the existing pack/load codec handles asset
// embedding and resolution. The summary used by the create-tab list
// lives in the SQLite `drafts` table, mirroring the archive on disk.
//
// Concurrency: saveDraft coalesces rapid back-to-back calls per id so
// a burst of edits during a single tick lands as a single zip write.
// While a flush is in flight only the latest pending preset is kept;
// older queued snapshots are dropped.

import { Directory, File } from 'expo-file-system';

import { gcAssets, ownerForDraft, unpinOwner } from './assets/AssetStore';
import { getDb } from './db';
import { Preset } from './operations';
import { DRAFTS_DIR, draftPathOf, presetPathOf } from './paths';
import { loadPreset, packPreset, type LoadedPreset } from './preset';

const MAX_DRAFTS = 20;

export type DraftSummary = {
  id: string;
  /** preset.meta.name at save time; empty string for unnamed drafts. */
  name: string;
  updatedAt: number;
  operationCount: number;
};

type Row = {
  id: string;
  name: string;
  operation_count: number;
  updated_at: number;
};

function rowToSummary(row: Row): DraftSummary {
  return {
    id: row.id,
    name: row.name,
    updatedAt: row.updated_at,
    operationCount: row.operation_count,
  };
}

function ensureDraftsDir(): void {
  const dir = new Directory(DRAFTS_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

/**
 * Drafts sorted newest-first. Filters out entries whose archive went
 * missing (e.g. partial write, manual cleanup) so the create tab does
 * not show dead cards.
 *
 * Edit-mode autosaves share the canonical preset id (so
 * subsequent autosaves overwrite a single archive), which means the
 * same id can appear under both PRESETS_DIR and DRAFTS_DIR after the
 * user explicitly saves. Drafts whose id collides with a published
 * preset are filtered out here so they don't surface in the
 * "이어서 작업하기" list alongside the user's published frame.
 */
export async function listDrafts(): Promise<DraftSummary[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, name, operation_count, updated_at FROM drafts ORDER BY updated_at DESC',
  );
  return rows
    .filter((r) => new File(draftPathOf(r.id)).exists)
    .filter((r) => !new File(presetPathOf(r.id)).exists)
    .map(rowToSummary);
}

/** Resolve a draft id to a loaded preset (operations + extracted assets). */
export async function loadDraft(id: string): Promise<LoadedPreset> {
  return loadPreset(draftPathOf(id));
}

// --- Coalescing save dispatcher ---------------------------------------

const pendingByDraft = new Map<string, Preset>();
const inFlightByDraft = new Map<string, Promise<void>>();

async function flushDraft(id: string): Promise<void> {
  while (pendingByDraft.has(id)) {
    const preset = pendingByDraft.get(id)!;
    pendingByDraft.delete(id);
    try {
      ensureDraftsDir();
      await packPreset({ preset, outDir: DRAFTS_DIR, skipIndex: true });
      const db = await getDb();
      const now = Date.now();
      const updatedAt = preset.meta.updatedAt ?? now;
      // ON CONFLICT keeps the row's created_at intact; only the
      // mutable summary fields and updated_at get refreshed.
      await db.runAsync(
        `INSERT INTO drafts
          (id, name, operation_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           operation_count = excluded.operation_count,
           updated_at = excluded.updated_at`,
        id,
        preset.meta.name ?? '',
        preset.operations.length,
        updatedAt,
        updatedAt,
      );
      await pruneIfNeeded();
    } catch (e) {
      console.warn('[phosom:drafts] saveDraft: write failed', e);
      // Persist the pending preset so the next flush retries it.
      // Without this, a transient failure (disk full, DB locked)
      // would silently drop the draft.
      if (!pendingByDraft.has(id)) {
        pendingByDraft.set(id, preset);
      }
    }
  }
  // Clear in-flight BEFORE checking for a newly-queued pending.
  // Between the last pendingByDraft.has(id) returning false and
  // this point, saveDraft might have pushed another preset —
  // if the in-flight guard is still up, the caller sees it as
  // in-flight and returns without starting a new flush,
  // permanently losing the preset.
  inFlightByDraft.delete(id);
  if (pendingByDraft.has(id)) {
    inFlightByDraft.set(id, flushDraft(id));
  }
}

/**
 * Persist the preset under its own id. Coalesces rapid calls so a
 * burst of edits in one tick lands as a single archive write. Safe to
 * call once per do without throttling.
 */
export function saveDraft(preset: Preset): void {
  const id = preset.meta.id;
  if (!id) return;
  pendingByDraft.set(id, preset);
  if (inFlightByDraft.has(id)) return;
  inFlightByDraft.set(id, flushDraft(id));
}

/** Drop a draft and its asset pins. Safe to call for unknown ids. */
export async function deleteDraft(id: string): Promise<void> {
  pendingByDraft.delete(id);
  const file = new File(draftPathOf(id));
  if (file.exists) file.delete();
  const db = await getDb();
  await db.runAsync('DELETE FROM drafts WHERE id = ?', id);
  await unpinOwner(ownerForDraft(id)).catch((err) => {
    console.warn('[phosom:drafts] deleteDraft: unpinOwner failed', id, err);
  });
  await gcAssets().catch((err) => {
    console.warn('[phosom:drafts] deleteDraft: gcAssets failed', id, err);
  });
}

/**
 * Trim the draft list to the newest MAX_DRAFTS, removing older
 * archives + their pins. Called automatically from saveDraft after a
 * successful write.
 */
async function pruneIfNeeded(): Promise<void> {
  const db = await getDb();
  const overflow = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM drafts
     ORDER BY updated_at DESC
     LIMIT -1 OFFSET ?`,
    MAX_DRAFTS,
  );
  if (overflow.length === 0) return;
  for (const row of overflow) {
    const file = new File(draftPathOf(row.id));
    if (file.exists) file.delete();
    await db.runAsync('DELETE FROM drafts WHERE id = ?', row.id);
    await unpinOwner(ownerForDraft(row.id)).catch((err) => {
      console.warn('[phosom:drafts] pruneIfNeeded: unpinOwner failed', row.id, err);
    });
  }
  await gcAssets().catch((err) => {
    console.warn('[phosom:drafts] pruneIfNeeded: gcAssets failed', err);
  });
}
