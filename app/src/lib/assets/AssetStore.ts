// Content-addressed asset store.
//
// Each call to `ingest` hashes the source file's bytes, deduplicates
// against an `assets` table, and copies the file into
// documentDirectory/assets/<hash>.<ext> when the bytes are new. Callers
// reference assets through opaque `asset:<hash>.<ext>` strings rather
// than file paths so the on-disk layout can change without touching
// preset archives.
//
// Lifetime is tracked in `asset_refs` (hash, preset_path). A pin is the
// row's existence; gc() drops files whose hash has no surviving rows.

import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';

import { getDb } from '../db';
import { asFileUri, type FileUri } from '../fileUri';

const ASSETS_DIR = Paths.document.uri + 'assets/';
const SCHEME = 'asset:';

function ensureDir(): void {
  const dir = new Directory(ASSETS_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // Copy into a fresh ArrayBuffer-backed view so the typing matches
  // BufferSource regardless of whether the source uses SharedArrayBuffer.
  const view = new Uint8Array(bytes.byteLength);
  view.set(bytes);
  const buffer = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, view);
  const out = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < out.length; i++) {
    hex += out[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function extOf(uri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(uri);
  return (m ? m[1] : 'bin').toLowerCase();
}

export type AssetRef = string; // "asset:<hash>.<ext>"

export type IngestResult = {
  ref: AssetRef;
  hash: string;
  ext: string;
  byteLength: number;
};

/** True for opaque asset refs produced by this module. */
export function isAssetRef(value: string | undefined | null): boolean {
  return !!value && value.startsWith(SCHEME);
}

function makeRef(hash: string, ext: string): AssetRef {
  return `${SCHEME}${hash}.${ext}`;
}

function parseRef(ref: AssetRef): { hash: string; ext: string } | null {
  if (!ref.startsWith(SCHEME)) return null;
  const tail = ref.slice(SCHEME.length);
  const dot = tail.lastIndexOf('.');
  if (dot < 0) return null;
  return { hash: tail.slice(0, dot), ext: tail.slice(dot + 1) };
}

function pathFor(hash: string, ext: string): FileUri {
  // ASSETS_DIR is rooted at Paths.document.uri which is always a
  // file:// URI on the platforms we ship.
  return asFileUri(`${ASSETS_DIR}${hash}.${ext}`);
}

/** file:// URI for an existing ref. Throws if the ref isn't recognized. */
export function resolveAssetRef(ref: AssetRef): FileUri {
  const parsed = parseRef(ref);
  if (!parsed) throw new Error(`Invalid asset ref: ${ref}`);
  return pathFor(parsed.hash, parsed.ext);
}

/**
 * Hash `sourceUri`, store its bytes under documentDirectory/assets/ if
 * not already present, and return the asset ref. Subsequent ingests of
 * identical bytes are no-ops on disk (just hit the row).
 */
export async function ingestAsset(sourceUri: FileUri): Promise<IngestResult> {
  ensureDir();
  const source = new File(sourceUri);
  const bytes = await source.bytes();
  const hash = await sha256Hex(bytes);
  const ext = extOf(sourceUri);
  const ref = makeRef(hash, ext);
  const dest = pathFor(hash, ext);

  const db = await getDb();
  const existing = await db.getFirstAsync<{ hash: string }>(
    'SELECT hash FROM assets WHERE hash = ? LIMIT 1',
    hash,
  );
  if (!existing) {
    const destFile = new File(dest);
    if (destFile.exists) destFile.delete();
    destFile.create();
    destFile.write(bytes);
    await db.runAsync(
      'INSERT OR REPLACE INTO assets (hash, ext, path, byte_length, created_at) VALUES (?, ?, ?, ?, ?)',
      hash,
      ext,
      dest,
      bytes.length,
      Date.now(),
    );
  }
  return { ref, hash, ext, byteLength: bytes.length };
}

/** Read raw bytes for a previously ingested asset. */
export async function readAssetBytes(ref: AssetRef): Promise<Uint8Array> {
  return await new File(resolveAssetRef(ref)).bytes();
}

/**
 * Record that `presetPath` references the given asset hashes. Existing
 * pins for the preset are replaced wholesale so the row set always
 * mirrors the preset's current `frame.json`.
 */
export async function pinAssets(presetPath: string, refs: AssetRef[]): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM asset_refs WHERE preset_path = ?', presetPath);
  for (const ref of refs) {
    const parsed = parseRef(ref);
    if (!parsed) continue;
    await db.runAsync(
      'INSERT OR IGNORE INTO asset_refs (hash, preset_path) VALUES (?, ?)',
      parsed.hash,
      presetPath,
    );
  }
}

/** Drop every pin held by `presetPath`. The asset rows survive until gc(). */
export async function unpinPreset(presetPath: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM asset_refs WHERE preset_path = ?', presetPath);
}

/**
 * Sweep assets with no surviving refs. Returns how many files+rows
 * were removed. Safe to call at any time; preset deletes invoke this
 * after unpin.
 */
export async function gcAssets(): Promise<number> {
  const db = await getDb();
  const orphaned = await db.getAllAsync<{ hash: string; ext: string; path: string }>(
    `SELECT a.hash, a.ext, a.path
     FROM assets a
     LEFT JOIN asset_refs r ON r.hash = a.hash
     WHERE r.hash IS NULL`,
  );
  for (const row of orphaned) {
    const file = new File(row.path);
    if (file.exists) {
      try {
        file.delete();
      } catch (err) {
        console.warn('gcAssets: failed to delete', row.path, err);
      }
    }
    await db.runAsync('DELETE FROM assets WHERE hash = ?', row.hash);
  }
  return orphaned.length;
}

export { ASSETS_DIR };
