// Post-shutter pipeline for the camera session.
//
//   composeFrame (Skia composite)
//     → saveCapturedPhoto (DB row + cache file)
//     → MediaLibrary Phosom album register
//     → backupCapturedPhoto (fire-and-forget cloud backup)
//
// `saveCompositeAndAlbum` is the synchronous half — by the time it
// resolves the user has a usable local photo + a gallery entry. Cloud
// backup is fire-and-forget on top: callers schedule it without awaiting
// so a stalled network never blocks the gallery navigation.

import * as MediaLibrary from 'expo-media-library';

import { backupPhoto, isSignedIn } from '@/online';
import { type CapturedPhotoRecord, markBackedUp, saveCapturedPhoto } from './capturedPhotos';
import { type Preset } from './operations';
import { capturedPhotoUri } from './paths';
import { composeFrame } from './skia/composeFrame';

const PHOSOM_ALBUM = 'Phosom';

function guessExt(uri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(uri);
  return m ? m[1].toLowerCase() : 'png';
}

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

export type BackupInput = {
  recordId: string;
  fileUri: string;
  serverFrameId: string | undefined;
  frameTitle: string;
};

/**
 * Best-effort cloud backup that runs alongside the local save. Only
 * triggers when the frame is server-hosted (serverFrameId present) AND
 * the user is signed in — otherwise the local row remains local-only
 * and the photo preview screen surfaces a retry affordance.
 *
 * Errors are intentionally swallowed at this layer: the user already
 * has a usable local photo, and the gallery navigation has already
 * completed by the time this resolves.
 */
export async function backupCapturedPhoto(input: BackupInput): Promise<void> {
  if (!input.serverFrameId) return;
  if (!(await isSignedIn())) return;
  const ext = guessExt(input.fileUri);
  try {
    const photo = await backupPhoto({
      fileUri: input.fileUri,
      ext,
      frameId: input.serverFrameId,
      frameTitle: input.frameTitle,
    });
    await markBackedUp(input.recordId, {
      serverId: photo.id,
      imageUrl: photo.imageUrl,
    });
  } catch (e) {
    console.warn('[phosom:photos] auto-backup failed', e);
  }
}

export { capturedPhotoUri };
