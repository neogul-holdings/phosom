// Editor draft persistence.
//
// Saved automatically per-do during a new-frame edit so the user can
// crash-resume from the create tab. Each draft is a full
// .frame.preset zip stored under <documents>/drafts/, the same format
// as a published preset — the existing pack/load codec handles asset
// embedding and resolution. A side-car index.json keeps a small
// summary so listing the create-tab cards does not require unzipping
// every archive.
//
// Concurrency: saveDraft coalesces rapid back-to-back calls per id so
// a burst of edits during a single tick lands as a single zip write.
// While a flush is in flight only the latest pending preset is kept;
// older queued snapshots are dropped.

import { Directory, File, Paths } from 'expo-file-system';

import { gcAssets, unpinPreset } from './assets/AssetStore';
import { asFileUri } from './fileUri';
import { Preset } from './operations';
import { loadPreset, packPreset, type LoadedPreset } from './preset';

const DRAFTS_DIR = Paths.document.uri + 'drafts/';
const INDEX_FILE = DRAFTS_DIR + 'index.json';
const MAX_DRAFTS = 20;

export type DraftSummary = {
  id: string;
  /** Resolved file URI to the draft archive. */
  path: string;
  /** preset.meta.name at save time; may be empty for unnamed drafts. */
  name: string;
  updatedAt: number;
  operationCount: number;
};

type IndexFile = { drafts: DraftSummary[] };

function ensureDraftsDir(): void {
  const dir = new Directory(DRAFTS_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

async function readIndex(): Promise<IndexFile> {
  const file = new File(INDEX_FILE);
  if (!file.exists) return { drafts: [] };
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.drafts)) return { drafts: [] };
    return parsed as IndexFile;
  } catch {
    return { drafts: [] };
  }
}

function writeIndex(idx: IndexFile): void {
  ensureDraftsDir();
  const file = new File(INDEX_FILE);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(idx));
}

function draftPath(id: string): string {
  return asFileUri(`${DRAFTS_DIR}${id}.frame.preset`);
}

/**
 * Drafts sorted newest-first. Filters out entries whose archive went
 * missing (e.g. partial write, manual cleanup) so the create tab does
 * not show dead cards.
 */
export async function listDrafts(): Promise<DraftSummary[]> {
  const idx = await readIndex();
  return idx.drafts
    .filter((d) => new File(d.path).exists)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Resolve a draft id to a loaded preset (operations + extracted assets). */
export async function loadDraft(id: string): Promise<LoadedPreset> {
  return loadPreset(draftPath(id));
}

// --- Coalescing save dispatcher ---------------------------------------

const pendingByDraft = new Map<string, Preset>();
const inFlightByDraft = new Map<string, Promise<void>>();

async function flushDraft(id: string): Promise<void> {
  while (pendingByDraft.has(id)) {
    const preset = pendingByDraft.get(id)!;
    pendingByDraft.delete(id);
    try {
      await packPreset({ preset, outDir: DRAFTS_DIR, skipIndex: true });
      const summary: DraftSummary = {
        id,
        path: draftPath(id),
        name: preset.meta.name ?? '',
        updatedAt: preset.meta.updatedAt ?? Date.now(),
        operationCount: preset.operations.length,
      };
      const idx = await readIndex();
      const others = idx.drafts.filter((d) => d.id !== id);
      writeIndex({ drafts: [summary, ...others] });
      await pruneIfNeeded();
    } catch (e) {
      console.warn('drafts.saveDraft: write failed', e);
    }
  }
  inFlightByDraft.delete(id);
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
  const path = draftPath(id);
  const file = new File(path);
  if (file.exists) file.delete();
  const idx = await readIndex();
  const remaining = idx.drafts.filter((d) => d.id !== id);
  if (remaining.length !== idx.drafts.length) {
    writeIndex({ drafts: remaining });
  }
  await unpinPreset(path).catch(() => {});
  await gcAssets().catch(() => {});
}

/**
 * Trim the draft list to the newest MAX_DRAFTS, removing older
 * archives + their pins. Called automatically from saveDraft after a
 * successful write.
 */
async function pruneIfNeeded(): Promise<void> {
  const idx = await readIndex();
  if (idx.drafts.length <= MAX_DRAFTS) return;
  const sorted = [...idx.drafts].sort((a, b) => b.updatedAt - a.updatedAt);
  const keep = sorted.slice(0, MAX_DRAFTS);
  const drop = sorted.slice(MAX_DRAFTS);
  writeIndex({ drafts: keep });
  for (const d of drop) {
    const f = new File(d.path);
    if (f.exists) f.delete();
    await unpinPreset(d.path).catch(() => {});
  }
  await gcAssets().catch(() => {});
}
