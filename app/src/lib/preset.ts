// Preset file IO — reads/writes .frame.preset archives under documentDirectory
// and extracts them into the cache directory for <Image> consumption. The
// pure zip encoding lives in presetCodec.ts.
//
// Uses the new File/Directory API from expo-file-system so reads and writes
// stream raw bytes instead of round-tripping through base64. The legacy
// FileSystem namespace is still imported for downloadAsync/uploadAsync until
// those have a one-to-one replacement.

import { Directory, File, Paths } from 'expo-file-system';

import {
  AssetRef,
  ingestAsset,
  isAssetRef,
  pinAssets,
  resolveAssetRef,
  unpinPreset,
  gcAssets,
} from './assets/AssetStore';
import { asFileUri, type FileUri } from './fileUri';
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

async function readFileBytes(uri: FileUri): Promise<Uint8Array> {
  return await new File(uri).bytes();
}

function writeFileBytes(uri: FileUri, bytes: Uint8Array): void {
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
  /**
   * Override the destination directory. Defaults to PRESETS_DIR for
   * canonical preset storage. Drafts redirect into their own folder so
   * the archives are not picked up by listPresets() or surfaced in the
   * My Frames grid.
   */
  outDir?: string;
  /**
   * When true, skip indexPresetMeta — the archive will not appear in
   * the My Frames index even though it lives on disk. Asset pinning
   * still runs so embedded refs survive GC. Drafts use this.
   */
  skipIndex?: boolean;
};

/** Write preset to documentDirectory/presets/<id>.frame.preset. Returns file URI. */
export async function packPreset(input: PackInput): Promise<string> {
  const outDir = input.outDir ?? PRESETS_DIR;
  ensureDir(outDir);

  // Walk drawImage ops and route every local-file source through the
  // asset store. The output is a fresh operations array — never mutate
  // the caller's preset, since it may also be the editor's React
  // state. After this loop every op.source is either an asset: ref,
  // an http(s)/data URI, or a legacy "assets/..." key. The legacy
  // path stays so older presets keep loading; new saves are uniformly
  // content-addressed.
  const referencedRefs: AssetRef[] = [];
  const normalizedOps: Operation[] = [];
  for (const op of input.preset.operations) {
    if (op.op !== 'drawImage') {
      normalizedOps.push(op);
      continue;
    }
    const src = op.source;
    if (!src) {
      normalizedOps.push(op);
      continue;
    }
    if (isAssetRef(src)) {
      referencedRefs.push(src);
      normalizedOps.push(op);
      continue;
    }
    if (src.startsWith('assets/') || /^(https?:|data:)/.test(src)) {
      normalizedOps.push(op);
      continue;
    }
    // After narrowing past asset:, assets/, http(s):, data:, what
    // remains must be a local file URI; brand it so the resize+ingest
    // chain can flow through expo-file-system safely.
    const localUri = asFileUri(src);
    const optimized = await resizeAssetForPack(localUri, op);
    const ingested = await ingestAsset(optimized);
    normalizedOps.push({ ...op, source: ingested.ref });
    referencedRefs.push(ingested.ref);
  }
  const preset: Preset = { ...input.preset, operations: normalizedOps };

  // Caller-supplied raw assetUris stay byte-keyed for backwards compat
  // (the editor doesn't use this path today, but keep it functional).
  const assets: Record<string, Uint8Array> = {};
  for (const [key, uri] of Object.entries(input.assetUris ?? {})) {
    assets[key] = await readFileBytes(asFileUri(uri));
  }
  // Embed every referenced asset under a hash-based archive key so the
  // archive is self-contained even if the local store gets pruned.
  for (const ref of referencedRefs) {
    const key = archiveKeyForRef(ref);
    if (assets[key]) continue;
    assets[key] = await readFileBytes(resolveAssetRef(ref));
  }

  const thumbnailBytes = input.thumbnailUri
    ? await readFileBytes(asFileUri(input.thumbnailUri))
    : undefined;

  const zipBytes = await encodePresetZip({ preset, assets, thumbnailBytes });

  const outPath = asFileUri(`${outDir}${preset.meta.id}.frame.preset`);
  writeFileBytes(outPath, zipBytes);
  if (!input.skipIndex) {
    await indexPresetMeta(outPath, preset, thumbnailBytes).catch(() => {});
  }
  await pinAssets(outPath, referencedRefs).catch((err) => {
    console.warn('packPreset: pinAssets failed', err);
  });
  return outPath;
}

/** Archive-relative path for an asset ref: assets/<hash>.<ext>. */
function archiveKeyForRef(ref: AssetRef): string {
  const tail = ref.slice('asset:'.length);
  return `assets/${tail}`;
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
  const zipBytes = await readFileBytes(asFileUri(presetFileUri));
  const { preset, entries } = await decodePresetZip(zipBytes);

  const extractId = preset.meta.id || 'preset';
  const extractDir = `${EXTRACT_DIR}${extractId}/`;
  ensureDir(extractDir);
  ensureDir(extractDir + 'assets/');

  for (const [relPath, data] of Object.entries(entries)) {
    const dest = asFileUri(extractDir + relPath);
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
      if (isAssetRef(src)) {
        // Hash-keyed: prefer the persistent store, fall back to the
        // archive copy that was written next to it.
        try {
          return { ...op, source: resolveAssetRef(src) } as Operation;
        } catch {
          return { ...op, source: extractDir + archiveKeyForRef(src) } as Operation;
        }
      }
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
  // Drop this preset's asset pins, then collect any asset whose last
  // pin just disappeared.
  await unpinPreset(presetFileUri).catch(() => {});
  await gcAssets().catch(() => {});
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

  // Pin any asset refs the imported preset declares so a future GC pass
  // doesn't strip files referenced only by imported presets. Legacy
  // (basename-keyed) sources stay archive-only and are not pinned —
  // they live inside the .frame.preset itself anyway.
  const refs: AssetRef[] = [];
  for (const op of preset.operations) {
    if (op.op !== 'drawImage') continue;
    const src = (op as DrawImageOp).source;
    if (isAssetRef(src)) refs.push(src);
  }
  if (refs.length > 0) {
    await pinAssets(candidate, refs).catch((err) => {
      console.warn('importPreset: pinAssets failed', err);
    });
  }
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
  const dest = asFileUri(extractDir + thumbnailRel);
  const parent = dest.substring(0, dest.lastIndexOf('/') + 1);
  ensureDir(parent);
  writeFileBytes(dest, bytes);
  return dest;
}

export { PRESETS_DIR, EXTRACT_DIR };
