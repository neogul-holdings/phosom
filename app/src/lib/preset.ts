// Preset file IO — reads/writes .frame.preset archives under documentDirectory
// and extracts them into the cache directory for <Image> consumption. The
// pure zip/base64 encoding lives in presetCodec.ts.

import * as FileSystem from 'expo-file-system/legacy';

import { DrawImageOp, Operation, Preset } from './operations';
import {
  base64ToUint8,
  bytesToBase64,
  decodePresetMeta,
  decodePresetZip,
  encodePresetZip,
} from './presetCodec';
import { indexPreset, removeIndexEntry } from './presetIndex';

const PRESETS_DIR = FileSystem.documentDirectory + 'presets/';
const EXTRACT_DIR = FileSystem.cacheDirectory + 'preset-extracts/';

async function ensureDir(path: string) {
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) await FileSystem.makeDirectoryAsync(path, { intermediates: true });
}

async function readFileBytes(uri: string): Promise<Uint8Array> {
  const b64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return base64ToUint8(b64);
}

async function writeFileBytes(uri: string, bytes: Uint8Array): Promise<void> {
  const b64 = await bytesToBase64(bytes);
  await FileSystem.writeAsStringAsync(uri, b64, {
    encoding: FileSystem.EncodingType.Base64,
  });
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
  await ensureDir(PRESETS_DIR);
  const preset = input.preset;

  // Gather asset URIs: caller-supplied entries + any drawImage source that
  // points at a local file. Rewrites each op's source to its archive key.
  const assetUris: Record<string, string> = { ...(input.assetUris ?? {}) };
  for (const op of preset.operations) {
    if (op.op !== 'drawImage') continue;
    const src = (op as DrawImageOp).source;
    if (!src) continue;
    if (src.startsWith('assets/')) continue;
    if (/^(https?:|data:)/.test(src)) continue;
    const fname = src.split('/').pop() ?? `img-${Date.now()}.png`;
    const key = `assets/${fname}`;
    assetUris[key] = src;
    (op as DrawImageOp).source = key;
  }

  const assets: Record<string, Uint8Array> = {};
  for (const [key, uri] of Object.entries(assetUris)) {
    assets[key] = await readFileBytes(uri);
  }

  const thumbnailBytes = input.thumbnailUri ? await readFileBytes(input.thumbnailUri) : undefined;

  const zipBytes = await encodePresetZip({ preset, assets, thumbnailBytes });

  const outPath = `${PRESETS_DIR}${preset.meta.id}.frame.preset`;
  await writeFileBytes(outPath, zipBytes);
  await indexPreset(outPath).catch(() => {});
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
  await ensureDir(EXTRACT_DIR);
  const zipBytes = await readFileBytes(presetFileUri);
  const { preset, entries } = await decodePresetZip(zipBytes);

  const extractId = preset.meta.id || 'preset';
  const extractDir = `${EXTRACT_DIR}${extractId}/`;
  await ensureDir(extractDir);
  await ensureDir(extractDir + 'assets/');

  await Promise.all(
    Object.entries(entries).map(async ([relPath, data]) => {
      const dest = extractDir + relPath;
      const parent = dest.substring(0, dest.lastIndexOf('/') + 1);
      await ensureDir(parent);
      await writeFileBytes(dest, data);
    }),
  );

  const thumbnailUri =
    preset.meta.thumbnail && (await FileSystem.getInfoAsync(extractDir + preset.meta.thumbnail)).exists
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
  await ensureDir(PRESETS_DIR);
  const files = await FileSystem.readDirectoryAsync(PRESETS_DIR);
  return files
    .filter((f) => f.endsWith('.frame.preset'))
    .map((f) => PRESETS_DIR + f);
}

export async function deletePreset(presetFileUri: string): Promise<void> {
  await FileSystem.deleteAsync(presetFileUri, { idempotent: true });
  await removeIndexEntry(presetFileUri).catch(() => {});
}

/**
 * Copy an external .frame.preset into the app's presets directory after
 * validating it has a frame.json. Returns the new path on success. If a
 * preset with the same id already exists, the imported copy is saved under
 * a new filename so the original isn't overwritten.
 */
export async function importPreset(sourceUri: string): Promise<string> {
  await ensureDir(PRESETS_DIR);
  const bytes = await readFileBytes(sourceUri);
  const preset = await decodePresetMeta(bytes);
  const baseId = preset.meta.id || `imported-${Date.now()}`;

  let candidate = `${PRESETS_DIR}${baseId}.frame.preset`;
  if ((await FileSystem.getInfoAsync(candidate)).exists) {
    candidate = `${PRESETS_DIR}${baseId}-${Date.now()}.frame.preset`;
  }
  await writeFileBytes(candidate, bytes);
  await indexPreset(candidate).catch(() => {});
  return candidate;
}

export { PRESETS_DIR, EXTRACT_DIR };
