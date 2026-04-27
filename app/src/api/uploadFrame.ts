// Ship a locally-packed .frame.preset + thumbnail to the server.
//
// The server expects three steps in order: reserve object keys
// (requestUploadUrls), PUT the bytes to R2, then finalize with
// createFrame(). Each step is idempotent enough to retry on its own —
// a dangling pending upload is cleaned up by the server eventually.

import { createFrame, requestUploadUrls, uploadFrameAssets, type Frame } from './frames';

async function fileUriToBlob(uri: string): Promise<Blob> {
  // fetch() on a file:// URI resolves via RN's networking layer and
  // returns the bytes as a Blob — no expo-file-system reads needed.
  const res = await fetch(uri);
  return res.blob();
}

export type UploadFrameInput = {
  presetUri: string;
  thumbnailUri: string;
  name: string;
  description?: string;
  width: number;
  height: number;
};

export async function uploadFrame(input: UploadFrameInput): Promise<Frame> {
  const urls = await requestUploadUrls();
  const [presetBlob, thumbBlob] = await Promise.all([
    fileUriToBlob(input.presetUri),
    fileUriToBlob(input.thumbnailUri),
  ]);
  await uploadFrameAssets(urls, presetBlob, thumbBlob);
  return createFrame({
    pendingId: urls.pendingId,
    name: input.name,
    description: input.description,
    width: input.width,
    height: input.height,
  });
}
