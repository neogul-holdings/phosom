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
  isAssetSource,
  isContentAddressedSource,
} from './assetSource';
import { resolveAssetSource, type ResolveCtx } from './assetResolve';
import {
  ingestAsset,
  ownerForDraft,
  ownerForPreset,
  ownerForServerFrame,
  pinAssets,
  storePathFor,
} from './assets/AssetStore';
import { asFileUri, type FileUri } from './fileUri';
import { DrawImageOp, Operation, Preset, TakeCameraOp } from './operations';
import {
  DRAFTS_DIR,
  PRESETS_DIR,
  SERVER_CACHE_DIR,
} from './paths';
import { encodePresetZip, decodePresetZip } from './presetCodec';
import { indexPresetMeta } from './presetIndex';
import { resizeAssetForPack } from './resizeAsset';

const EXTRACT_DIR = Paths.cache.uri + 'preset-extracts/';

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
    await indexPresetMeta(preset, thumbnailBytes).catch((err) => {
      console.warn('[phosom:preset] packPreset: indexPresetMeta failed', preset.meta.id, err);
    });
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

// `deletePreset` lives in ./presetLifecycle alongside the other
// AssetStore-aware lifecycle steps; re-export here so existing
// `import { deletePreset } from '@/lib/preset'` call sites keep working.
export { deletePreset } from './presetLifecycle';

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
