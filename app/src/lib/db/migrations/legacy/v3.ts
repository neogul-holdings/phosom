// Frozen-in-time helpers for the v3 → v4 migration. App code MUST NOT
// import this file.
//
// Until v4, drafts persisted as an `index.json` side-car file inside
// documentDirectory/drafts/, mirroring the .frame.preset archive
// names. v4 promotes the index into a SQLite table so the create-tab
// list query joins the same DB as the rest of the app.

import { Directory, File, Paths } from 'expo-file-system';

const V3_DRAFTS_DIR = Paths.document.uri + 'drafts/';
const V3_INDEX_FILE = V3_DRAFTS_DIR + 'index.json';

/** Shape of an entry inside the legacy `drafts/index.json`. */
export type V3DraftSummary = {
  id: string;
  /** Absolute file URI to the draft archive at v3. */
  path: string;
  name: string;
  updatedAt: number;
  operationCount: number;
};

type V3IndexFile = { drafts: V3DraftSummary[] };

/**
 * Read every draft summary recorded in the legacy index.json. Returns
 * an empty array when the file is absent, malformed, or unreadable —
 * the migration will simply have nothing to import for that case.
 */
export async function readV3DraftIndex(): Promise<V3DraftSummary[]> {
  const file = new File(V3_INDEX_FILE);
  if (!file.exists) return [];
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as V3IndexFile;
    if (!parsed || !Array.isArray(parsed.drafts)) return [];
    return parsed.drafts.filter(
      (d) =>
        d &&
        typeof d.id === 'string' &&
        typeof d.name === 'string' &&
        typeof d.updatedAt === 'number' &&
        typeof d.operationCount === 'number',
    );
  } catch {
    return [];
  }
}

/** Drop the legacy index.json after a successful import. The .frame.preset archives stay. */
export function deleteV3DraftIndex(): void {
  const file = new File(V3_INDEX_FILE);
  if (file.exists) {
    try {
      file.delete();
    } catch (err) {
      console.warn('migrations.v4: failed to delete legacy index.json', err);
    }
  }
  // The drafts/ directory itself stays — archives still live there.
  const dir = new Directory(V3_DRAFTS_DIR);
  if (!dir.exists) return;
}
