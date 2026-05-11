// High-level preset lifecycle — import / delete + AssetStore pin
// reconciliation. Sits one layer above the zip IO primitives in
// preset.ts: this module orchestrates `presetIndex`, `AssetStore`, and
// the canonical PRESETS_DIR archive together so deleting / importing a
// frame leaves the on-disk + on-DB state coherent.
//
// External callers should keep importing from `./preset` — that module
// re-exports `deletePreset` / `importPreset` to preserve the existing
// import path.

import { Directory, File } from 'expo-file-system';

import {
  type AssetSource,
  asAssetSource,
  filenameOf,
  hashOfAssetSource,
  isAssetSource,
  isContentAddressedSource,
} from './assetSource';
import {
  gcAssets,
  importAssetFromArchive,
  ownerForPreset,
  pinAssets,
  unpinOwner,
} from './assets/AssetStore';
import { DrawImageOp, Operation, TakeCameraOp } from './operations';
import { PRESETS_DIR, presetPathOf } from './paths';
import { decodePresetZip } from './presetCodec';
import { indexPresetMeta, removeIndexEntry } from './presetIndex';

const FRAME_PRESET_SUFFIX = '.frame.preset';

function ensureDir(uri: string): void {
  const dir = new Directory(uri);
  if (!dir.exists) dir.create({ intermediates: true });
}

function maybeSourceOf(op: Operation): string | undefined {
  if (op.op === 'drawImage') return (op as DrawImageOp).source;
  if (op.op === 'takeCamera') return (op as TakeCameraOp).source;
  return undefined;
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
 * validating it has a frame.json. Returns the new preset id on success.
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
    const archiveBytes = entries[archiveKey];
    if (!archiveBytes) continue;
    await importAssetFromArchive(archiveBytes, hash, ext).catch((err) => {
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
