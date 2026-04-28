// Preset file IO — reads/writes .frame.preset archives under documentDirectory
// and extracts them into the cache directory for <Image> consumption. The
// pure zip encoding lives in presetCodec.ts.
//
// Uses the new File/Directory API from expo-file-system so reads and writes
// stream raw bytes instead of round-tripping through base64. The legacy
// FileSystem namespace is still imported for downloadAsync/uploadAsync until
// those have a one-to-one replacement.

import { Directory, File, Paths } from 'expo-file-system';

import { DrawImageOp, Operation, Preset } from './operations';
import { decodePresetZip, encodePresetZip } from './presetCodec';
import { indexPreset, indexPresetMeta, removeIndexEntry } from './presetIndex';
import { resizeAssetForPack } from './resizeAsset';

const PRESETS_DIR = Paths.document.uri + 'presets/';
const EXTRACT_DIR = Paths.cache.uri + 'preset-extracts/';

function ensureDir(uri: string): void {
  const dir = new Directory(uri);
  if (!dir.exists) dir.create({ intermediates: true });
}

async function readFileBytes(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

function writeFileBytes(uri: string, bytes: Uint8Array): void {
  const file = new File(uri);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
}

export type PackInput = {
  preset: Preset;
  thumbnailUri?: string; // local file:// or http(s):// uri, will be embedded
  /**
   * Asset uris to embed: map of archive-relative name -> source uri.
   * If an op's `source` already matches an assets/ key here, nothing else is needed.
   * Otherwise the op's source is copied in under its filename.
   */
  assetUris?: Record<string, string>;
};

/** Write preset to documentDirectory/presets/<id>.frame.preset. Returns file URI. */
export async function packPreset(input: PackInput): Promise<string> {
  ensureDir(PRESETS_DIR);
  const preset = input.preset;

  // Gather asset URIs: caller-supplied entries + any drawImage source that
  // points at a local file. Each local source is resized to the rectangle
  // it actually renders into before being copied into the archive.
  const assetUris: Record<string, string> = { ...(input.assetUris ?? {}) };
  for (const op of preset.operations) {
    if (op.op !== 'drawImage') continue;
    const draw = op as DrawImageOp;
    const src = draw.source;
    if (!src) continue;
    if (src.startsWith('assets/')) continue;
    if (/^(https?:|data:)/.test(src)) continue;
    const optimized = await resizeAssetForPack(src, draw);
    const fname = optimized.split('/').pop() ?? `img-${Date.now()}.png`;
    const key = `assets/${fname}`;
    assetUris[key] = optimized;
    draw.source = key;
  }

  const assets: Record<string, Uint8Array> = {};
  for (const [key, uri] of Object.entries(assetUris)) {
    assets[key] = await readFileBytes(uri);
  }

  const thumbnailBytes = input.thumbnailUri ? await readFileBytes(input.thumbnailUri) : undefined;

  const zipBytes = await encodePresetZip({ preset, assets, thumbnailBytes });

  const outPath = `${PRESETS_DIR}${preset.meta.id}.frame.preset`;
  writeFileBytes(outPath, zipBytes);
  // Index from the in-memory preset/thumbnail rather than re-reading the
  // file we just wrote.
  await indexPresetMeta(outPath, preset, thumbnailBytes).catch(() => {});
  return outPath;
}

export type LoadedPreset = {
  preset: Preset;
  /** Directory containing extracted assets and thumbnail. */
  extractDir: string;
  /** URI for the thumbnail if present. */
  thumbnailUri?: string;
  /** Rewritten operations: archive-relative sources become file:// uris. */
  resolvedOperations: Operation[];
};

/** Read a .frame.preset, extract to cache, and rewrite operation sources. */
export async function loadPreset(presetFileUri: string): Promise<LoadedPreset> {
  ensureDir(EXTRACT_DIR);
  const zipBytes = await readFileBytes(presetFileUri);
  const { preset, entries } = await decodePresetZip(zipBytes);

  const extractId = preset.meta.id || 'preset';
  const extractDir = `${EXTRACT_DIR}${extractId}/`;
  ensureDir(extractDir);
  ensureDir(extractDir + 'assets/');

  for (const [relPath, data] of Object.entries(entries)) {
    const dest = extractDir + relPath;
    const parent = dest.substring(0, dest.lastIndexOf('/') + 1);
    ensureDir(parent);
    writeFileBytes(dest, data);
  }

  const thumbnailUri =
    preset.meta.thumbnail && new File(extractDir + preset.meta.thumbnail).exists
      ? extractDir + preset.meta.thumbnail
      : undefined;

  const resolvedOperations: Operation[] = preset.operations.map((op) => {
    if (op.op === 'drawImage') {
      const src = (op as DrawImageOp).source;
      if (src?.startsWith('assets/')) {
        return { ...op, source: extractDir + src } as Operation;
      }
    }
    return op;
  });

  return { preset, extractDir, thumbnailUri, resolvedOperations };
}

export async function listPresets(): Promise<string[]> {
  ensureDir(PRESETS_DIR);
  const dir = new Directory(PRESETS_DIR);
  return dir
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.uri.endsWith('.frame.preset'))
    .map((f) => f.uri);
}

export async function deletePreset(presetFileUri: string): Promise<void> {
  const file = new File(presetFileUri);
  if (file.exists) file.delete();
  await removeIndexEntry(presetFileUri).catch(() => {});
}

/**
 * Copy an external .frame.preset into the app's presets directory after
 * validating it has a frame.json. Returns the new path on success. If a
 * preset with the same id already exists, the imported copy is saved under
 * a new filename so the original isn't overwritten.
 */
export async function importPreset(sourceUri: string): Promise<string> {
  ensureDir(PRESETS_DIR);
  const sourceFile = new File(sourceUri);
  // Open the zip exactly once: pull the preset metadata + thumbnail bytes
  // out, then stream-copy the archive to its final location. Indexing
  // reuses the in-memory preset so we never have to re-decode the file.
  const bytes = await sourceFile.bytes();
  const { preset, entries } = await decodePresetZip(bytes);
  const baseId = preset.meta.id || `imported-${Date.now()}`;

  let candidate = `${PRESETS_DIR}${baseId}.frame.preset`;
  if (new File(candidate).exists) {
    candidate = `${PRESETS_DIR}${baseId}-${Date.now()}.frame.preset`;
  }
  sourceFile.copy(new File(candidate));

  const thumbnailBytes = preset.meta.thumbnail ? entries[preset.meta.thumbnail] : undefined;
  await indexPresetMeta(candidate, preset, thumbnailBytes).catch(() => {});
  return candidate;
}

/**
 * Write just the thumbnail.png for a preset to the same cache path
 * loadPreset would extract it to. Used by indexPresetMeta to populate
 * the mypage grid thumbnail without unpacking every asset.
 */
export function writeThumbnailToCache(
  presetId: string,
  thumbnailRel: string,
  bytes: Uint8Array,
): string {
  ensureDir(EXTRACT_DIR);
  const extractDir = `${EXTRACT_DIR}${presetId || 'preset'}/`;
  ensureDir(extractDir);
  const dest = extractDir + thumbnailRel;
  const parent = dest.substring(0, dest.lastIndexOf('/') + 1);
  ensureDir(parent);
  writeFileBytes(dest, bytes);
  return dest;
}

export { PRESETS_DIR, EXTRACT_DIR };
