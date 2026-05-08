// Helper for the main server's presigned-URL upload flow.
//
// Backend: GET /api/v1/files/presigned-url?prefix=<X>&contentType=<Y>
//   → { presignedUrl, fileUrl }
//
// `presignedUrl` is the S3-issued PUT target (5-minute TTL); `fileUrl`
// is the CloudFront read URL the client embeds into the eventual
// /frames or /assets POST. The two are different — uploading happens
// straight to S3, reads go through the CDN.
//
// Backend whitelists the contentType to image/png|jpeg|webp. The
// helper enforces that on the client side too so a bad mime never
// even hits the network.

import { request } from './http/client';

const TAG = '[phosom:upload]';

/**
 * Categories the backend recognizes for S3 key prefixing. Keep this
 * enum-ish so callers get autocompletion + a TS error on typos.
 */
export type FilePrefix = 'PROFILES' | 'FRAMES' | 'ASSETS' | 'PHOTOS';

export type AllowedContentType = 'image/png' | 'image/jpeg' | 'image/webp';

const ALLOWED: ReadonlySet<AllowedContentType> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export type PresignedUrlPair = {
  /** S3 PUT target. 5-minute TTL. */
  presignedUrl: string;
  /** Public CloudFront URL to embed in subsequent POST bodies. */
  fileUrl: string;
};

/**
 * Reserve a presigned PUT URL for one upload. Returns the matching
 * fileUrl alongside — that's the value to embed in the next API call
 * (POST /frames imageUrl, recipeJson source, …).
 */
export async function getPresignedUrl(
  prefix: FilePrefix,
  contentType: string,
): Promise<PresignedUrlPair> {
  if (!ALLOWED.has(contentType as AllowedContentType)) {
    throw new Error(
      `getPresignedUrl: contentType ${contentType} not in image/{png,jpeg,webp}`,
    );
  }
  const qs = `prefix=${prefix}&contentType=${encodeURIComponent(contentType)}`;
  console.log(`${TAG} requesting presigned URL prefix=${prefix} ct=${contentType}`);
  return request<PresignedUrlPair>(`/api/v1/files/presigned-url?${qs}`, {
    requireAuth: true,
  });
}

/**
 * Best-effort mapping from a file extension (`png`, `jpg`, `jpeg`,
 * `webp`) to one of the backend's allowed content types. Throws if
 * the extension wouldn't pass the server's whitelist — better to
 * catch the mismatch on the client than wait for a 400.
 */
export function contentTypeForExt(ext: string): AllowedContentType {
  const lower = ext.toLowerCase();
  if (lower === 'png') return 'image/png';
  if (lower === 'jpg' || lower === 'jpeg') return 'image/jpeg';
  if (lower === 'webp') return 'image/webp';
  throw new Error(`contentTypeForExt: unsupported extension '${ext}'`);
}
