// High-level preset lifecycle — currently exposes only `deletePreset`,
// which removes a canonical user preset's on-disk archive, its
// preset_index row, and any AssetStore pins it held, then runs gc.
//
// Until S14P31F201-358 this module also handled `.frame.preset` import
// (unzip + asset rehydration + pinning); that feature is gone and the
// surrounding helpers (decodePresetZip, AssetStore archive ingest,
// pinAssets, AssetSource branding) are no longer needed here. Should a
// new lifecycle entry land (e.g. preset export to a different shape) it
// can build alongside `deletePreset` in this file.
//
// External callers should keep importing from `./preset` — that module
// re-exports `deletePreset` to preserve the existing import path.

import { File } from 'expo-file-system';

import { gcAssets, ownerForPreset, unpinOwner } from './assets/AssetStore';
import { presetPathOf } from './paths';
import { removeIndexEntry } from './presetIndex';

/**
 * Delete a canonical user preset by id. Removes the on-disk archive,
 * the preset_index row, and any asset pins it held; then runs gc.
 */
export async function deletePreset(presetId: string): Promise<void> {
  const file = new File(presetPathOf(presetId));
  if (file.exists) file.delete();
  await removeIndexEntry(presetId).catch((err) => {
    console.warn('[phosom:preset] deletePreset: removeIndexEntry failed', presetId, err);
  });
  await unpinOwner(ownerForPreset(presetId)).catch((err) => {
    console.warn('[phosom:preset] deletePreset: unpinOwner failed', presetId, err);
  });
  await gcAssets().catch((err) => {
    console.warn('[phosom:preset] deletePreset: gcAssets failed', presetId, err);
  });
}
