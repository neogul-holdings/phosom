// Preset packaging: .frame.preset = zip of { frame.json, thumbnail.png, assets/* }.
//
// Archive layout:
//   frame.json          preset metadata + operations
//   thumbnail.png       thumbnail rendering (optional)
//   assets/*            images referenced by drawImage ops
//
// `source` paths in operations that are archive-relative are stored as
// "assets/<name>". During load, archive-relative sources are rewritten to
// file:// URIs in the extracted cache directory so <Image source> works.

import JSZip from 'jszip';
import * as FileSystem from 'expo-file-system/legacy';

import {
  Preset,
  Operation,
  DrawImageOp,
  ensureCanvas,
  SCHEMA_VERSION,
} from './operations';
import { indexPreset, removeIndexEntry } from './presetIndex';

const PRESETS_DIR = FileSystem.documentDirectory + 'presets/';
const EXTRACT_DIR = FileSystem.cacheDirectory + 'preset-extracts/';

async function ensureDir(path: string) {
  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists) await FileSystem.makeDirectoryAsync(path, { intermediates: true });
}

async function bytesToBase64(bytes: Uint8Array): Promise<string> {
  // React Native btoa exists via the polyfill, but chunking avoids stack overflow.
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  // eslint-disable-next-line no-undef
  return global.btoa ? global.btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
}

async function base64ToUint8(b64: string): Promise<Uint8Array> {
  // eslint-disable-next-line no-undef
  const bin = global.atob ? global.atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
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
  const zip = new JSZip();
  const preset = ensureCanvas(input.preset);

  // Collect asset sources. Any op.source that isn't a remote/data uri and
  // isn't already keyed in input.assetUris gets adopted as-is by filename.
  const assets: Record<string, string> = { ...(input.assetUris ?? {}) };
  for (const op of preset.operations) {
    if (op.op !== 'drawImage') continue;
    const src = (op as DrawImageOp).source;
    if (!src) continue;
    if (src.startsWith('assets/')) continue;
    if (/^(https?:|data:)/.test(src)) continue;
    // file:// or absolute local — embed by filename
    const fname = src.split('/').pop() ?? `img-${Date.now()}.png`;
    const key = `assets/${fname}`;
    assets[key] = src;
    (op as DrawImageOp).source = key;
  }

  // Embed assets
  for (const [archivePath, uri] of Object.entries(assets)) {
    const b64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const bytes = await base64ToUint8(b64);
    zip.file(archivePath, bytes);
  }

  // Embed thumbnail
  if (input.thumbnailUri) {
    const b64 = await FileSystem.readAsStringAsync(input.thumbnailUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const bytes = await base64ToUint8(b64);
    zip.file('thumbnail.png', bytes);
    preset.meta.thumbnail = 'thumbnail.png';
  }

  // Frame JSON
  preset.meta.schemaVersion = SCHEMA_VERSION;
  preset.meta.updatedAt = Date.now();
  zip.file('frame.json', JSON.stringify(preset, null, 2));

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const b64 = await bytesToBase64(bytes);

  const outPath = `${PRESETS_DIR}${preset.meta.id}.frame.preset`;
  await FileSystem.writeAsStringAsync(outPath, b64, {
    encoding: FileSystem.EncodingType.Base64,
  });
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
  const b64 = await FileSystem.readAsStringAsync(presetFileUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = await base64ToUint8(b64);
  const zip = await JSZip.loadAsync(bytes);

  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('Missing frame.json in preset');
  const preset: Preset = JSON.parse(frameRaw);

  const extractId = preset.meta.id || 'preset';
  const extractDir = `${EXTRACT_DIR}${extractId}/`;
  await ensureDir(extractDir);
  await ensureDir(extractDir + 'assets/');

  // Write assets + thumbnail to cache
  const fileWrites: Promise<void>[] = [];
  zip.forEach((relPath, entry) => {
    if (entry.dir) return;
    if (relPath === 'frame.json') return;
    fileWrites.push(
      (async () => {
        const data = await entry.async('uint8array');
        const b = await bytesToBase64(data);
        const dest = extractDir + relPath;
        const parent = dest.substring(0, dest.lastIndexOf('/') + 1);
        await ensureDir(parent);
        await FileSystem.writeAsStringAsync(dest, b, {
          encoding: FileSystem.EncodingType.Base64,
        });
      })(),
    );
  });
  await Promise.all(fileWrites);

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
 * validating it loads. Returns the new path on success. If a preset with the
 * same id already exists, the imported copy is saved under a new filename so
 * the original isn't overwritten.
 */
export async function importPreset(sourceUri: string): Promise<string> {
  await ensureDir(PRESETS_DIR);
  const b64 = await FileSystem.readAsStringAsync(sourceUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = await base64ToUint8(b64);
  const zip = await JSZip.loadAsync(bytes);
  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('frame.json을 찾을 수 없어요');
  const preset: Preset = JSON.parse(frameRaw);
  const baseId = preset.meta.id || `imported-${Date.now()}`;

  let candidate = `${PRESETS_DIR}${baseId}.frame.preset`;
  if ((await FileSystem.getInfoAsync(candidate)).exists) {
    candidate = `${PRESETS_DIR}${baseId}-${Date.now()}.frame.preset`;
  }
  await FileSystem.writeAsStringAsync(candidate, b64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  await indexPreset(candidate).catch(() => {});
  return candidate;
}

export { PRESETS_DIR, EXTRACT_DIR };
