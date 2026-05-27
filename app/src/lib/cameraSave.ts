// Synchronous half of the camera-session post-shutter pipeline.
//
//   composeFrame (Skia composite)
//     → saveCapturedPhoto (DB row + cache file)
//     → MediaLibrary Phosom album register (best-effort)
//
// By the time this function resolves the user has a usable local photo
// + a gallery entry. Cloud backup is fire-and-forget on top and lives
// in the route component (it crosses the offline → online boundary so
// it must be wired from a route, not from this offline-side module).
//
// Album save is best-effort: if it fails, the DB row and file are
// already committed and the user still has their photo. The album
// error is logged but does NOT roll back or propagate — the user
// already has a usable result.

import * as MediaLibrary from 'expo-media-library';

import { type CapturedPhotoRecord, deleteCapturedPhoto, saveCapturedPhoto } from './capturedPhotos';
import { type Preset } from './operations';
import { composeFrame } from './skia/composeFrame';

const TAG = '[phosom:cameraSave]';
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

export type SaveResult = {
  /** Always present when the save succeeded. The composite was rendered
      and the DB row was written. */
  record: CapturedPhotoRecord;
  /** true when the composite was successfully registered in the Phosom
      gallery album. false means the photo is only in the app's internal
      storage — it still appears in mypage but won't show in the system
      gallery unless the user grants permission later. */
  savedToAlbum: boolean;
  /** MediaLibrary permission status after save. Caller can use this
      to decide whether to show a settings-redirect dialog. */
  albumPermission: 'granted' | 'denied' | 'undetermined' | 'permanently_denied';
};

/**
 * Run the synchronous half of the post-shutter pipeline:
 *   1. Off-screen Skia composite at canvas-native resolution
 *      (composeFrame samples source camera photos from their full
 *      resolution into the final PNG, unlike the previous view-shot
 *      path which was bound to display size).
 *   2. Persist the captured-photo DB row so it surfaces in mypage.
 *   3. Register into the gallery's Phosom album — best-effort,
 *      does NOT roll back the DB row on failure.
 *
 * The caller receives a SaveResult so it can surface whether the album
 * save succeeded, but the photo is always usable — the DB row is the
 * source of truth for "saved successfully".
 */
export async function saveCompositeAndAlbum(
  input: SaveCompositeInput,
): Promise<SaveResult> {
  const canvasOp = input.preset.operations[0];
  const w = (canvasOp as any).width;
  const h = (canvasOp as any).height;
  console.log(`${TAG} compose start canvas=${w}x${h} type=${input.preset.meta.type}`);

  const uri = await composeFrame(input.preset, input.captured, input.textOverrides, {
    extractDir: input.extractDir,
  });
  console.log(`${TAG} compose done uri=${uri.slice(0, 50)}...`);

  let record: CapturedPhotoRecord;
  try {
    record = await saveCapturedPhoto({
      sourceUri: uri,
      presetId: input.preset.meta.id,
      presetName: input.preset.meta.name,
      serverFrameId: input.serverFrameId,
    });
    console.log(`${TAG} db row saved id=${record.id} filename=${record.filename}`);
  } catch (e) {
    console.warn(`${TAG} db save failed — photo lost`, e);
    throw e;
  }

  let savedToAlbum = false;
  let albumPermission: SaveResult['albumPermission'] = 'undetermined';
  try {
    // Use getPermissionsAsync first to avoid re-prompting on every save.
    // requestPermissionsAsync is only called when status is undetermined;
    // if already granted or denied, we skip the system dialog.
    const existing = await MediaLibrary.getPermissionsAsync(false);
    const perm =
      existing.status === 'undetermined'
        ? await MediaLibrary.requestPermissionsAsync(false)
        : existing;
    console.log(`${TAG} media permission status=${perm.status} canAskAgain=${perm.canAskAgain}`);
    if (perm.granted) {
      albumPermission = 'granted';
      await saveToPhosomAlbum(uri);
      savedToAlbum = true;
      console.log(`${TAG} album save ok`);
    } else {
      albumPermission = perm.canAskAgain ? 'denied' : 'permanently_denied';
      console.log(`${TAG} album save skipped — permission ${albumPermission}`);
    }
  } catch (e) {
    albumPermission = 'denied';
    // Album registration is best-effort. The user's photo is already
    // committed (DB row + file). Log the failure so it's traceable
    // but don't throw — the caller already has a valid record.
    console.warn(`${TAG} album save failed (best-effort, not fatal)`, e);
  }

  return { record, savedToAlbum, albumPermission };
}
