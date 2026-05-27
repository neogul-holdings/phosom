// Two-step upload flow for a captured photo:
//   1. PUT the composited image bytes to a presigned S3 URL (prefix=PHOTOS).
//   2. POST /photos with the resulting CloudFront URL + frameId.
//
// Mirrors the publishSticker pattern in online/assets/upload.ts. The
// caller (camera-session) supplies a local file URI from the
// captured-photos directory; we let the existing uploadFileByUri
// helper handle the presigned dance.

import { uploadFileByUri } from '../frames/translate';

import { savePhoto, type Photo } from './api';

const TAG = '[phosom:photos]';

export type BackupPhotoInput = {
  /** Local file URI of the composited image. */
  fileUri: string;
  /** Image extension — drives Content-Type negotiation with the
     presigned URL issuer. composeFrame currently emits PNG. */
  ext: string;
  /** Server frame PK (Long stringified). Required by POST /photos. */
  frameId: string;
  /** Frame title to echo back into the returned Photo. Not sent on
     the wire. */
  frameTitle: string;
};

/**
 * Upload a captured composite to S3 and register it server-side.
 * Returns the freshly-created Photo so the caller can persist the
 * server id alongside the local row.
 *
 * Two-step flow:
 *   1. PUT to presigned S3 URL (prefix=PHOTOS)
 *   2. POST /photos to register the CDN URL + frameId server-side
 *
 * If step 2 fails after step 1 succeeds, the S3 object becomes orphaned
 * (no server DB record references it). This is logged with enough detail
 * to support a future cleanup sweep.
 */
export async function backupPhoto(input: BackupPhotoInput): Promise<Photo> {
  // Guard: frameId must be a valid number string (server PK).
  // NaN / undefined / non-numeric would produce a cryptic server error.
  const numericId = Number(input.frameId);
  if (!Number.isFinite(numericId) || numericId <= 0) {
    throw new Error(`backupPhoto: invalid frameId "${input.frameId}"`);
  }
  console.log(
    `${TAG} backup requested frameId=${input.frameId} title="${input.frameTitle}" ext=${input.ext}`,
  );
  let fileUrl: string;
  try {
    fileUrl = await uploadFileByUri(input.fileUri, input.ext, 'PHOTOS');
    console.log(`${TAG} put ok → ${fileUrl.slice(0, 60)}...`);
  } catch (e) {
    console.warn(`${TAG} S3 PUT failed — photo not uploaded`, e);
    throw e;
  }
  try {
    const photo = await savePhoto({
      frameId: input.frameId,
      imageUrl: fileUrl,
      frameTitle: input.frameTitle,
    });
    console.log(`${TAG} registered server-side photoId=${photo.id}`);
    return photo;
  } catch (e) {
    // S3 PUT succeeded but POST /photos failed — the object is orphaned
    // in S3. Log full detail so a cleanup process can find it.
    console.warn(
      `${TAG} S3 orphan: PUT succeeded but POST /photos failed. ` +
        `fileUrl=${fileUrl} frameId=${input.frameId}`,
      e,
    );
    throw e;
  }
}
