// Captured photos storage: composited preset + photo renders saved
// after a camera session. The image file lives under
// documentDirectory/captured-photos/ when filename is set; render-time
// URI is computed via capturedPhotoUri(). Cloud-backup state lives on
// the same row:
//
//   server_id  — main server's photo PK once the upload succeeds
//   image_url  — CDN URL of the backed-up composite (also the source
//                of truth for "remote-only" rows synced from /photos
//                that have no local file yet)
//
// A row's preferred render URI is therefore:
//   1. capturedPhotoUri(filename)  if filename
//   2. image_url                   for remote-only entries
//
// Local-only rows have server_id = null. After auto-backup runs,
// markBackedUp() flips both server_id and image_url onto the
// existing row in-place.

import { Directory, File } from 'expo-file-system';

import { getDb } from './db';
import { CAPTURED_PHOTOS_DIR, capturedPhotoUri } from './paths';

export type CapturedPhotoRecord = {
  id: string;
  /** Basename inside CAPTURED_PHOTOS_DIR. Empty string for remote-only
     rows that haven't been downloaded locally. */
  filename: string;
  presetId?: string;
  presetName?: string;
  createdAt: number;
  /** Main-server photo PK once the row has been backed up. */
  serverId?: string;
  /** CDN URL of the backed-up composite. Also the render source for
     remote-only rows. */
  imageUrl?: string;
  /** Server frame's Long PK (stringified). Stamped at capture time
     when the user entered the camera from a server-hosted frame.
     Lets manual-retry on the photo preview run POST /photos without
     re-resolving the frame. */
  serverFrameId?: string;
};

function ensureDir() {
  const dir = new Directory(CAPTURED_PHOTOS_DIR);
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
  /** Server frame's Long PK if known. Persisted so the photo's manual
     backup retry doesn't need to resolve the frame again. */
  serverFrameId?: string;
};

type Row = {
  id: string;
  filename: string;
  preset_id: string | null;
  preset_name: string | null;
  created_at: number;
  server_id: string | null;
  image_url: string | null;
  server_frame_id: string | null;
};

function rowToRecord(row: Row): CapturedPhotoRecord {
  return {
    id: row.id,
    filename: row.filename,
    presetId: row.preset_id ?? undefined,
    presetName: row.preset_name ?? undefined,
    createdAt: row.created_at,
    serverId: row.server_id ?? undefined,
    imageUrl: row.image_url ?? undefined,
    serverFrameId: row.server_frame_id ?? undefined,
  };
}

/**
 * Resolve a record's render URI. Local file when present, else the
 * CDN URL for remote-only rows. Returns null when neither is set —
 * caller should treat this as a broken row (or render a placeholder).
 */
export function resolvePhotoUri(record: CapturedPhotoRecord): string | null {
  if (record.filename) return capturedPhotoUri(record.filename);
  if (record.imageUrl) return record.imageUrl;
  return null;
}

/** Copy a captured composite into app storage and insert metadata. */
export async function saveCapturedPhoto(input: SaveInput): Promise<CapturedPhotoRecord> {
  ensureDir();
  const id = makeId();
  const ext = guessExt(input.sourceUri);
  const filename = `${id}.${ext}`;
  const dest = capturedPhotoUri(filename);
  new File(input.sourceUri).copy(new File(dest));

  const record: CapturedPhotoRecord = {
    id,
    filename,
    presetId: input.presetId,
    presetName: input.presetName,
    createdAt: Date.now(),
    serverFrameId: input.serverFrameId,
  };

  const db = await getDb();
  await db.runAsync(
    'INSERT INTO captured_photos (id, filename, preset_id, preset_name, created_at, server_frame_id) VALUES (?, ?, ?, ?, ?, ?)',
    record.id,
    record.filename,
    record.presetId ?? null,
    record.presetName ?? null,
    record.createdAt,
    record.serverFrameId ?? null,
  );
  return record;
}

/** List saved captured photos, newest first. */
export async function listCapturedPhotos(): Promise<CapturedPhotoRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT id, filename, preset_id, preset_name, created_at, server_id, image_url, server_frame_id FROM captured_photos ORDER BY created_at DESC',
  );
  return rows.map(rowToRecord);
}

export async function deleteCapturedPhoto(id: string): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ filename: string }>(
    'SELECT filename FROM captured_photos WHERE id = ?',
    id,
  );
  if (row?.filename) {
    const f = new File(capturedPhotoUri(row.filename));
    if (f.exists) f.delete();
  }
  await db.runAsync('DELETE FROM captured_photos WHERE id = ?', id);
}

/**
 * Stamp a local row with the server PK + CDN URL after a successful
 * backup. Idempotent: a re-run with the same values is a no-op.
 */
export async function markBackedUp(
  id: string,
  patch: { serverId: string; imageUrl: string },
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE captured_photos SET server_id = ?, image_url = ? WHERE id = ?',
    patch.serverId,
    patch.imageUrl,
    id,
  );
}

/**
 * Find an existing row for a server PK. Used by the gallery sync to
 * decide whether to insert a remote-only row or skip (already linked).
 */
export async function findByServerId(
  serverId: string,
): Promise<CapturedPhotoRecord | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(
    'SELECT id, filename, preset_id, preset_name, created_at, server_id, image_url, server_frame_id FROM captured_photos WHERE server_id = ? LIMIT 1',
    serverId,
  );
  return row ? rowToRecord(row) : null;
}

/**
 * Insert a row that exists only on the server (no local file). The
 * gallery treats these the same as local rows but renders from the
 * CDN URL via {@link resolvePhotoUri}. createdAt comes from the
 * server's timestamp so the unified list sorts correctly.
 */
export async function insertRemoteOnlyPhoto(input: {
  serverId: string;
  imageUrl: string;
  frameTitle: string;
  createdAtMs: number;
}): Promise<CapturedPhotoRecord> {
  const id = `remote-${input.serverId}`;
  const record: CapturedPhotoRecord = {
    id,
    filename: '',
    presetName: input.frameTitle || undefined,
    createdAt: input.createdAtMs,
    serverId: input.serverId,
    imageUrl: input.imageUrl,
  };
  const db = await getDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO captured_photos
       (id, filename, preset_id, preset_name, created_at, server_id, image_url)
     VALUES (?, ?, NULL, ?, ?, ?, ?)`,
    record.id,
    record.filename,
    record.presetName ?? null,
    record.createdAt,
    record.serverId ?? null,
    record.imageUrl ?? null,
  );
  return record;
}

export { CAPTURED_PHOTOS_DIR };
