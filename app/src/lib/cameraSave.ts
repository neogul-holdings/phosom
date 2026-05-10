// Synchronous half of the camera-session post-shutter pipeline.
//
//   composeFrame (Skia composite)
//     → saveCapturedPhoto (DB row + cache file)
//     → MediaLibrary Phosom album register
//
// By the time this function resolves the user has a usable local photo
// + a gallery entry. Cloud backup is fire-and-forget on top and lives
// in the route component (it crosses the offline → online boundary so
// it must be wired from a route, not from this offline-side module).

import * as MediaLibrary from 'expo-media-library';

import { type CapturedPhotoRecord, saveCapturedPhoto } from './capturedPhotos';
import { type Preset } from './operations';
import { composeFrame } from './skia/composeFrame';

const PHOSOM_ALBUM = 'Phosom';

/**
 * Save a composite into the gallery's `Phosom` album so saved photos land at
 * `DCIM/Phosom/` instead of the gallery root. createAssetAsync first imports
 * the file at DCIM/, then addAssetsToAlbumAsync moves it (copy=false) into
 * the album. If the album doesn't exist yet, createAlbumAsync makes it and
 * uses the asset as the seed.
 */
async function saveToPhosomAlbum(fileUri: string): Promise<void> {
  const asset = await MediaLibrary.createAssetAsync(fileUri);
  const album = await MediaLibrary.getAlbumAsync(PHOSOM_ALBUM);
  if (album) {
    await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
  } else {
    await MediaLibrary.createAlbumAsync(PHOSOM_ALBUM, asset, false);
  }
}

export type SaveCompositeInput = {
  preset: Preset;
  captured: Record<string, string>;
  textOverrides: Record<string, string>;
  /** Resolution context for legacy basename sources. Forwarded to composeFrame. */
  extractDir?: string;
  /** Server frame's Long PK (stringified). Forwarded to the DB row so the
      backup leg knows which frame to attach the photo to. */
  serverFrameId?: string;
};

/**
 * Run the synchronous half of the post-shutter pipeline:
 *   1. Off-screen Skia composite at canvas-native resolution
 *      (composeFrame samples source camera photos from their full
 *      resolution into the final PNG, unlike the previous view-shot
 *      path which was bound to display size).
 *   2. Persist the captured-photo DB row so it surfaces in mypage.
 *   3. Register into the gallery's Phosom album when MediaLibrary
 *      permission is granted (best-effort — denied permission still
 *      lets the local row exist).
 */
export async function saveCompositeAndAlbum(
  input: SaveCompositeInput,
): Promise<CapturedPhotoRecord> {
  const uri = await composeFrame(input.preset, input.captured, input.textOverrides, {
    extractDir: input.extractDir,
  });
  const record = await saveCapturedPhoto({
    sourceUri: uri,
    presetId: input.preset.meta.id,
    presetName: input.preset.meta.name,
    serverFrameId: input.serverFrameId,
  });
  const perm = await MediaLibrary.requestPermissionsAsync();
  if (perm.granted) await saveToPhosomAlbum(uri);
  return record;
}
