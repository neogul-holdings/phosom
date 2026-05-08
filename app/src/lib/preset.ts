// Preset file IO — reads/writes .frame.preset archives under documentDirectory
// and extracts them into the cache directory for <Image> consumption. The
// pure zip encoding lives in presetCodec.ts.
//
// Uses the new File/Directory API from expo-file-system so reads and writes
// stream raw bytes instead of round-tripping through base64.
//
// SOURCE INVARIANT: a preset's drawImage / takeCamera op.source is always
// "assets/<filename>" — never a URI scheme. packPreset and loadPreset are
// the boundaries between memory state and zip; both keep the invariant
// intact (decodePresetZip migrates legacy `asset:` refs at the doorstep).

import { Directory, File, Paths } from 'expo-file-system';

import {
  type AssetSource,
  asAssetSource,
  filenameOf,
  hashOfAssetSource,
  isAssetSource,
  isContentAddressedSource,
} from './assetSource';
import { resolveAssetSource, type ResolveCtx } from './assetResolve';
import {
  gcAssets,
  importAssetFromArchive,
  ingestAsset,
  ownerForDraft,
  ownerForPreset,
  ownerForServerFrame,
  pinAssets,
  storePathFor,
  unpinOwner,
} from './assets/AssetStore';
import { asFileUri, type FileUri } from './fileUri';
import { DrawImageOp, Operation, Preset, TakeCameraOp } from './operations';
import {
  DRAFTS_DIR,
  PRESETS_DIR,
  SERVER_CACHE_DIR,
  presetPathOf,
} from './paths';
import { decodePresetZip, encodePresetZip } from './presetCodec';
import { indexPresetMeta, removeIndexEntry } from './presetIndex';
import { resizeAssetForPack } from './resizeAsset';

const EXTRACT_DIR = Paths.cache.uri + 'preset-extracts/';

const FRAME_PRESET_SUFFIX = '.frame.preset';

/**
 * Map an archive's destination directory to its asset_refs owner
 * namespace. PRESETS_DIR archives are canonical user frames; DRAFTS_DIR
 * archives are autosaves. Throws when called with any other directory
 * — that would mean a caller introduced a new preset destination
 * without thinking through how its assets get pinned.
 */
function ownerForOutDir(outDir: string, presetId: string): string {
  if (outDir === PRESETS_DIR) return ownerForPreset(presetId);
  if (outDir === DRAFTS_DIR) return ownerForDraft(presetId);
  if (outDir === SERVER_CACHE_DIR) return ownerForServerFrame(presetId);
  throw new Error(`packPreset: unknown outDir for asset owner: ${outDir}`);
}

/** Extract `<id>` from `${PRESETS_DIR}<id>.frame.preset`. Null when shape mismatches. */
function presetIdFromPath(presetPath: string): string | null {
  if (!presetPath.startsWith(PRESETS_DIR)) return null;
  if (!presetPath.endsWith(FRAME_PRESET_SUFFIX)) return null;
  const id = presetPath.slice(
    PRESETS_DIR.length,
    presetPath.length - FRAME_PRESET_SUFFIX.length,
  );
  return id || null;
}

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

function maybeSourceOf(op: Operation): string | undefined {
  if (op.op === 'drawImage') return (op as DrawImageOp).source;
  if (op.op === 'takeCamera') return (op as TakeCameraOp).source;
  return undefined;
}

function withSource<T extends Operation>(op: T, src: AssetSource): T {
  return { ...op, source: src } as T;
}

export type PackInput = {
  preset: Preset;
  thumbnailUri?: string;
  /**
   * Asset bytes to embed by archive-relative key. Rarely supplied —
   * packPreset normally derives bytes from the AssetStore + the
   * loader's extract dir.
   */
  assetUris?: Record<string, string>;
  /**
   * Resolution context for legacy basename sources. When the preset
   * was loaded from an existing archive, the extract dir is the only
   * place that holds the original bytes — pass it here so pack can
   * re-embed them. New presets (built fresh in the editor) don't need
   * this.
   */
  resolveCtx?: ResolveCtx;
  outDir?: string;
  skipIndex?: boolean;
};

/** Write preset to documentDirectory/presets/<id>.frame.preset. Returns file URI. */
export async function packPreset(input: PackInput): Promise<string> {
  const outDir = input.outDir ?? PRESETS_DIR;
  ensureDir(outDir);

  // Walk drawImage / takeCamera ops and route every local-file source
  // through the asset store. Output: a fresh operations array (never
  // mutates the caller's preset) where every source is an AssetSource.
  // Schemes like http(s):// or data:// are rejected outright — they
  // would violate the invariant and are not produced by any legitimate
  // editor flow.
  const referencedSources: AssetSource[] = [];
  const normalizedOps: Operation[] = [];
  for (const op of input.preset.operations) {
    const src = maybeSourceOf(op);
    if (!src) {
      normalizedOps.push(op);
      continue;
    }
    if (isAssetSource(src)) {
      const branded = asAssetSource(src);
      referencedSources.push(branded);
      normalizedOps.push(op);
      continue;
    }
    if (/^(https?:|data:)/.test(src)) {
      throw new Error(`packPreset: remote/data sources not allowed: ${src}`);
    }
    if (op.op !== 'drawImage') {
      // takeCamera doesn't ingest mid-shoot photos — those live only
      // until composeFrame consumes them.
      throw new Error(`packPreset: cannot ingest source for ${op.op}: ${src}`);
    }
    const localUri = asFileUri(src);
    const optimized = await resizeAssetForPack(localUri, op as DrawImageOp);
    const ingested = await ingestAsset(optimized);
    normalizedOps.push(withSource(op, ingested.source));
    referencedSources.push(ingested.source);
  }
  const preset: Preset = { ...input.preset, operations: normalizedOps };

  // Caller-supplied raw assetUris stay byte-keyed for backwards compat.
  const assets: Record<string, Uint8Array> = {};
  for (const [key, uri] of Object.entries(input.assetUris ?? {})) {
    assets[key] = await readFileBytes(asFileUri(uri));
  }
  // Embed every referenced asset under its archive-relative key.
  // Bytes come from the AssetStore (content-addressed) or the loader's
  // extract dir (legacy basenames).
  for (const src of referencedSources) {
    const archiveKey = `assets/${filenameOf(src)}`;
    if (assets[archiveKey]) continue;

    let bytes: Uint8Array | null = null;
    if (isContentAddressedSource(src)) {
      const path = storePathFor(src);
      if (path && new File(path).exists) {
        bytes = await readFileBytes(path);
      }
    }
    if (!bytes && input.resolveCtx) {
      try {
        const resolved = resolveAssetSource(src, input.resolveCtx);
        bytes = await readFileBytes(asFileUri(resolved));
      } catch {
        // fall through to throw below
      }
    }
    if (!bytes) {
      throw new Error(`packPreset: cannot resolve bytes for ${src}`);
    }
    assets[archiveKey] = bytes;
  }

  const thumbnailBytes = input.thumbnailUri
    ? await readFileBytes(asFileUri(input.thumbnailUri))
    : undefined;

  const zipBytes = await encodePresetZip({ preset, assets, thumbnailBytes });

  const outPath = asFileUri(`${outDir}${preset.meta.id}.frame.preset`);
  writeFileBytes(outPath, zipBytes);
  if (!input.skipIndex) {
    await indexPresetMeta(preset, thumbnailBytes).catch(() => {});
  }
  const owner = ownerForOutDir(outDir, preset.meta.id);
  await pinAssets(owner, referencedSources).catch((err) => {
    console.warn('packPreset: pinAssets failed', err);
  });
  return outPath;
}

export type LoadedPreset = {
  /** Canonical preset — every drawImage / takeCamera source is an AssetSource. */
  preset: Preset;
  /**
   * Directory the archive was extracted into. Pair this with the
   * preset when constructing a {@link ResolveCtx} so render code can
   * turn AssetSource values into file URIs at draw time.
   */
  extractDir: string;
  /** URI for the thumbnail if present. */
  thumbnailUri?: string;
};

/** Read a .frame.preset, extract to cache, and return the canonical preset. */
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

  return { preset, extractDir, thumbnailUri };
}

export async function listPresets(): Promise<string[]> {
  ensureDir(PRESETS_DIR);
  const dir = new Directory(PRESETS_DIR);
  return dir
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.uri.endsWith('.frame.preset'))
    .map((f) => f.uri);
}

/**
 * Delete a canonical user preset by id. Removes the on-disk archive,
 * the preset_index row, and any asset pins it held; then runs gc.
 */
export async function deletePreset(presetId: string): Promise<void> {
  const file = new File(presetPathOf(presetId));
  if (file.exists) file.delete();
  await removeIndexEntry(presetId).catch(() => {});
  await unpinOwner(ownerForPreset(presetId)).catch(() => {});
  await gcAssets().catch(() => {});
}

/**
 * Copy an external .frame.preset into the app's presets directory after
 * validating it has a frame.json. Returns the new path on success.
 */
export async function importPreset(sourceUri: string): Promise<string> {
  ensureDir(PRESETS_DIR);
  const sourceFile = new File(sourceUri);
  const bytes = await sourceFile.bytes();
  const { preset, entries } = await decodePresetZip(bytes);
  const baseId = preset.meta.id || `imported-${Date.now()}`;

  let candidate = `${PRESETS_DIR}${baseId}.frame.preset`;
  if (new File(candidate).exists) {
    candidate = `${PRESETS_DIR}${baseId}-${Date.now()}.frame.preset`;
  }
  sourceFile.copy(new File(candidate));

  const thumbnailBytes = preset.meta.thumbnail ? entries[preset.meta.thumbnail] : undefined;
  await indexPresetMeta(preset, thumbnailBytes).catch(() => {});

  // Copy every archive-embedded content-addressed asset into the
  // local AssetStore so subsequent renders, gc passes, and FK-checked
  // pin rows all see them. Legacy basename sources have no hash and
  // stay archive-only — they're served directly out of the extract
  // dir at render time.
  const sources: AssetSource[] = [];
  for (const op of preset.operations) {
    const src = maybeSourceOf(op);
    if (!src || !isAssetSource(src)) continue;
    const branded = asAssetSource(src);
    sources.push(branded);
    if (!isContentAddressedSource(branded)) continue;
    const hash = hashOfAssetSource(branded);
    if (!hash) continue;
    const filename = filenameOf(branded);
    const dotIdx = filename.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const ext = filename.slice(dotIdx + 1);
    const archiveKey = `assets/${filename}`;
    const bytes = entries[archiveKey];
    if (!bytes) continue;
    await importAssetFromArchive(bytes, hash, ext).catch((err) => {
      console.warn('importPreset: importAssetFromArchive failed', filename, err);
    });
  }
  const importedId = presetIdFromPath(candidate);
  if (importedId && sources.length > 0) {
    await pinAssets(ownerForPreset(importedId), sources).catch((err) => {
      console.warn('importPreset: pinAssets failed', err);
    });
  }
  return importedId ?? preset.meta.id;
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
