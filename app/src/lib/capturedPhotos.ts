// Captured photos storage: composited preset + photo renders saved after a
// camera session. The image file lives under documentDirectory/captured-photos/
// and its metadata lives in SQLite (captured_photos table).

import { Directory, File, Paths } from 'expo-file-system';

import { getDb } from './db';

const DIR = Paths.document.uri + 'captured-photos/';

export type CapturedPhotoRecord = {
  id: string;
  presetId?: string;
  presetName?: string;
  createdAt: number;
  /** file:// URI to the image. */
  uri: string;
};

function ensureDir() {
  const dir = new Directory(DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

function makeId(): string {
  return `shot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function guessExt(sourceUri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(sourceUri);
  return m ? m[1].toLowerCase() : 'jpg';
}

export type SaveInput = {
  sourceUri: string;
  presetId?: string;
  presetName?: string;
};

type Row = {
  id: string;
  uri: string;
  preset_id: string | null;
  preset_name: string | null;
  created_at: number;
};

function rowToRecord(row: Row): CapturedPhotoRecord {
  return {
    id: row.id,
    uri: row.uri,
    presetId: row.preset_id ?? undefined,
    presetName: row.preset_name ?? undefined,
    createdAt: row.created_at,
  };
}

/** Copy a captured composite into app storage and insert metadata. */
export async function saveCapturedPhoto(input: SaveInput): Promise<CapturedPhotoRecord> {
  ensureDir();
  const id = makeId();
  const ext = guessExt(input.sourceUri);
  const dest = `${DIR}${id}.${ext}`;
  new File(input.sourceUri).copy(new File(dest));

  const record: CapturedPhotoRecord = {
    id,
    presetId: input.presetId,
    presetName: input.presetName,
    createdAt: Date.now(),
    uri: dest,
  };

  const db = await getDb();
  await db.runAsync(
    'INSERT INTO captured_photos (id, uri, preset_id, preset_name, created_at) VALUES (?, ?, ?, ?, ?)',
    record.id,
    record.uri,
    record.presetId ?? null,
    record.presetName ?? null,
    record.createdAt,
  );
  return record;
}

/** List saved captured photos, newest first. */
export async function listCapturedPhotos(): Promise<CapturedPhotoRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, uri, preset_id, preset_name, created_at FROM captured_photos ORDER BY created_at DESC',
  );
  return rows.map(rowToRecord);
}

export async function deleteCapturedPhoto(id: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ uri: string }>(
    'SELECT uri FROM captured_photos WHERE id = ?',
    id,
  );
  if (row?.uri) {
    const f = new File(row.uri);
    if (f.exists) f.delete();
  }
  await db.runAsync('DELETE FROM captured_photos WHERE id = ?', id);
}

export { DIR as CAPTURED_PHOTOS_DIR };
