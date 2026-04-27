// Ship a locally-packed .frame.preset + thumbnail to the server.
//
// The server expects three steps in order: reserve object keys
// (requestUploadUrls), PUT the bytes to R2, then finalize with
// createFrame(). Each step is idempotent enough to retry on its own —
// a dangling pending upload is cleaned up by the server eventually.
//
// We use expo-file-system's uploadAsync for the PUTs. React Native's
// okhttp-backed fetch() rejects file:// URIs in release builds
// ("Expected URL scheme 'http' or 'https'"), so we can't just turn
// the local file into a Blob. uploadAsync streams the file from disk
// via the platform networking layer instead.

import * as FileSystem from 'expo-file-system/legacy';

import { createFrame, requestUploadUrls, type Frame } from './frames';

async function putFile(url: string, fileUri: string, contentType: string): Promise<void> {
  const res = await FileSystem.uploadAsync(url, fileUri, {
    httpMethod: 'PUT',
    headers: { 'Content-Type': contentType },
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Upload to ${url.split('?')[0]} failed: HTTP ${res.status}`);
  }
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
  await Promise.all([
    putFile(urls.presetPutUrl, input.presetUri, 'application/octet-stream'),
    putFile(urls.thumbnailPutUrl, input.thumbnailUri, 'image/png'),
  ]);
  return createFrame({
    pendingId: urls.pendingId,
    name: input.name,
    description: input.description,
    width: input.width,
    height: input.height,
  });
}
