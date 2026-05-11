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
 */
export async function backupPhoto(input: BackupPhotoInput): Promise<Photo> {
  console.log(
    `${TAG} backup requested frameId=${input.frameId} title="${input.frameTitle}"`,
  );
  const fileUrl = await uploadFileByUri(input.fileUri, input.ext, 'PHOTOS');
  console.log(`${TAG} put ok → ${fileUrl}`);
  return savePhoto({
    frameId: input.frameId,
    imageUrl: fileUrl,
    frameTitle: input.frameTitle,
  });
}
