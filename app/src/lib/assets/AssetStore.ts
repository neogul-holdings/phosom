// Content-addressed asset store.
//
// Each call to `ingestAsset` hashes the source file's bytes, deduplicates
// against an `assets` table, and copies the file into
// documentDirectory/assets/<hash>.<ext> when the bytes are new. Callers
// reference assets through AssetSource strings ("assets/<hash>.<ext>")
// rather than file paths so the on-disk layout can change without
// touching preset archives.
//
// Lifetime is tracked in `asset_refs` (hash, owner). Owner strings use
// the format 'preset:<id>' / 'draft:<id>' / 'sticker:<id>' so a single
// table covers all pinning reasons. A pin is the row's existence;
// gc() drops files whose hash has no surviving rows.

import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';

import { getDb } from '../db';
import { asFileUri, type FileUri } from '../fileUri';
import {
  type AssetSource,
  filenameOf,
  hashOfAssetSource,
  isContentAddressedSource,
  makeContentAddressedSource,
} from '../assetSource';

const ASSETS_DIR = Paths.document.uri + 'assets/';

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

export type IngestResult = {
  source: AssetSource;
  hash: string;
  ext: string;
  byteLength: number;
};

/**
 * Hash `sourceUri`, store its bytes under documentDirectory/assets/<hash>.<ext>
 * if not already present, and return an AssetSource. Subsequent ingests
 * of identical bytes are no-ops on disk (just hit the row).
 */
export async function ingestAsset(sourceUri: FileUri): Promise<IngestResult> {
  ensureDir();
  const source = new File(sourceUri);
  const bytes = await source.bytes();
  const hash = await sha256Hex(bytes);
  const ext = extOf(sourceUri);
  const dest = asFileUri(`${ASSETS_DIR}${hash}.${ext}`);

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
    // INSERT OR IGNORE rather than REPLACE: with FK ON DELETE CASCADE
    // on asset_refs, a REPLACE here would cascade-delete every pin to
    // this hash and silently lose them. The earlier `existing` lookup
    // already covers the common case; OR IGNORE just hardens the
    // race-condition tail.
    await db.runAsync(
      'INSERT OR IGNORE INTO assets (hash, ext, byte_length, created_at) VALUES (?, ?, ?, ?)',
      hash,
      ext,
      bytes.length,
      Date.now(),
    );
  }
  return {
    source: makeContentAddressedSource(hash, ext),
    hash,
    ext,
    byteLength: bytes.length,
  };
}

/**
 * Hash a buffer, store it under documentDirectory/assets/<hash>.<ext>
 * if absent, and return an AssetSource. Same content-addressed semantics
 * as {@link ingestAsset} but takes raw bytes instead of a file URI —
 * used by the server-frame download flow, which arrives at the bytes
 * via fetch() rather than a local file. Subsequent calls with identical
 * bytes are no-ops on disk.
 */
export async function ingestBytes(
  bytes: Uint8Array,
  ext: string,
): Promise<IngestResult> {
  ensureDir();
  const hash = await sha256Hex(bytes);
  const lowerExt = ext.toLowerCase();
  const dest = asFileUri(`${ASSETS_DIR}${hash}.${lowerExt}`);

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
    // See ingestAsset() for why this is INSERT OR IGNORE rather than
    // REPLACE — REPLACE would cascade-delete asset_refs pins.
    await db.runAsync(
      'INSERT OR IGNORE INTO assets (hash, ext, byte_length, created_at) VALUES (?, ?, ?, ?)',
      hash,
      lowerExt,
      bytes.length,
      Date.now(),
    );
  }
  return {
    source: makeContentAddressedSource(hash, lowerExt),
    hash,
    ext: lowerExt,
    byteLength: bytes.length,
  };
}

/**
 * Insert a verified hash/bytes pair directly, bypassing the SHA-256
 * recomputation in `ingestAsset`. Used by importPreset when copying
 * archive entries that already carry a hash-keyed filename — the
 * archive's key is the trusted hash, no need to re-hash on import.
 *
 * Idempotent: a second call for the same hash skips the file write
 * and the row insert. Not suitable for caller-supplied untrusted
 * input — use ingestAsset for that.
 */
export async function importAssetFromArchive(
  bytes: Uint8Array,
  hash: string,
  ext: string,
): Promise<void> {
  ensureDir();
  const lowerExt = ext.toLowerCase();
  const dest = asFileUri(`${ASSETS_DIR}${hash}.${lowerExt}`);

  const db = await getDb();
  const existing = await db.getFirstAsync<{ hash: string }>(
    'SELECT hash FROM assets WHERE hash = ? LIMIT 1',
    hash,
  );
  if (existing) return;

  const destFile = new File(dest);
  if (destFile.exists) destFile.delete();
  destFile.create();
  destFile.write(bytes);
  await db.runAsync(
    'INSERT OR IGNORE INTO assets (hash, ext, byte_length, created_at) VALUES (?, ?, ?, ?)',
    hash,
    lowerExt,
    bytes.length,
    Date.now(),
  );
}

/** Read raw bytes for a previously ingested content-addressed source. */
export async function readAssetBytes(src: AssetSource): Promise<Uint8Array> {
  if (!isContentAddressedSource(src)) {
    throw new Error(`readAssetBytes: not content-addressed: ${src}`);
  }
  const path = asFileUri(`${ASSETS_DIR}${filenameOf(src)}`);
  return await new File(path).bytes();
}

/** AssetStore path for a content-addressed source. Null for legacy basenames. */
export function storePathFor(src: AssetSource): FileUri | null {
  if (!isContentAddressedSource(src)) return null;
  return asFileUri(`${ASSETS_DIR}${filenameOf(src)}`);
}

/**
 * Owner namespace builders for asset_refs.owner. Owner strings follow
 * the format `<kind>:<id>` — using these helpers instead of inline
 * template literals at every call site keeps the namespace consistent
 * and makes "find usages" land on concrete symbols.
 */
export const ownerForPreset = (presetId: string) => `preset:${presetId}`;
export const ownerForDraft = (draftId: string) => `draft:${draftId}`;
/**
 * Owner key for assets pinned by the server-frame download cache. The
 * cache zip is named after the shareId UUID. Distinct from
 * `preset:<id>` so cache invalidation doesn't accidentally unpin a
 * local user preset that happens to share the same id.
 */
export const ownerForServerFrame = (shareId: string) => `server-frame:${shareId}`;
export const ownerForSticker = (stickerId: string) => `sticker:${stickerId}`;

/**
 * Record that `owner` references the given content-addressed sources.
 * Owners use the format `preset:<id>` / `draft:<id>` / `sticker:<id>` —
 * a single namespace handled by gcAssets via row-existence refcounting.
 *
 * Existing pins for the owner are replaced wholesale so the row set
 * always mirrors the owner's current source list. Legacy basename
 * sources have no hash and are skipped — they live inside the archive
 * itself and are not subject to gc.
 */
export async function pinAssets(
  owner: string,
  sources: AssetSource[],
): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM asset_refs WHERE owner = ?', owner);
  for (const src of sources) {
    const hash = hashOfAssetSource(src);
    if (!hash) continue;
    await db.runAsync(
      'INSERT OR IGNORE INTO asset_refs (hash, owner) VALUES (?, ?)',
      hash,
      owner,
    );
  }
}

/** Drop every pin held by `owner`. The asset rows survive until gc(). */
export async function unpinOwner(owner: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM asset_refs WHERE owner = ?', owner);
}

/**
 * Sweep assets with no surviving refs. Returns how many files+rows
 * were removed. Safe to call at any time.
 */
export async function gcAssets(): Promise<number> {
  const db = await getDb();
  const orphaned = await db.getAllAsync<{ hash: string; ext: string }>(
    `SELECT a.hash, a.ext
     FROM assets a
     LEFT JOIN asset_refs r ON r.hash = a.hash
     WHERE r.hash IS NULL`,
  );
  for (const row of orphaned) {
    const path = `${ASSETS_DIR}${row.hash}.${row.ext}`;
    const file = new File(path);
    if (file.exists) {
      try {
        file.delete();
      } catch (err) {
        console.warn('gcAssets: failed to delete', path, err);
      }
    }
    await db.runAsync('DELETE FROM assets WHERE hash = ?', row.hash);
  }
  return orphaned.length;
}

export { ASSETS_DIR };
