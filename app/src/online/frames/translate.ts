// Bridge between the main server's recipeJson + absolute asset URLs
// and the client's content-addressed asset model.
//
// The main server stores recipeJson as JSON text and references each
// frame asset by its CloudFront URL. The client side uses
// `assets/<sha256>.<ext>` AssetSource references throughout — that
// SOURCE INVARIANT is what lets the editor, camera, and packer share
// a single resolution path, and what makes the local AssetStore's
// dedup work.
//
// This module is the network-boundary translator in both directions:
//
// download:
//   1. walk a Preset coming from the server,
//   2. download every absolute-URL asset once,
//   3. ingest the bytes into the AssetStore (dedup happens here),
//   4. hand back a rewritten Preset whose op.source values are
//      AssetSource strings, plus the URL→AssetSource map for any
//      caller that needs to translate a non-recipe asset (thumbnail).
//
// upload (mirror image):
//   1. walk a locally-built Preset,
//   2. PUT every referenced AssetSource's bytes to a presigned S3 URL,
//   3. record the resulting CloudFront fileUrl in a source→fileUrl map,
//   4. hand back a rewritten Preset whose op.source values are
//      absolute URLs ready to embed in recipeJson + POST /frames.
//
// Anonymous downloads work because the main server's CloudFront URLs
// are public — fetch() doesn't need an Authorization header to pull
// asset bytes. Upload, by contrast, requires auth (presigned URL
// issuance is `requireAuth: true`).

import { File } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';

import { contentTypeForExt, getPresignedUrl } from '../files';

import {
  asAssetSource,
  filenameOf,
  type AssetSource,
} from '@/lib/assetSource';
import { ingestBytes, storePathFor } from '@/lib/assets/AssetStore';
import {
  type DrawImageOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
} from '@/lib/operations';

const TAG = '[phosom:download]';

function maybeSourceOf(op: Operation): string | undefined {
  if (op.op === 'drawImage') return (op as DrawImageOp).source;
  if (op.op === 'takeCamera') return (op as TakeCameraOp).source;
  return undefined;
}

function withSource<T extends Operation>(op: T, src: AssetSource): T {
  return { ...op, source: src } as T;
}

function isAbsoluteUrl(s: string): boolean {
  return /^https?:\/\//.test(s);
}

function extOfUrl(url: string): string {
  // Strip query/fragment, then read the trailing extension. CloudFront
  // URLs from the main server look like
  //   https://<cdn>/frames/user_<id>/<uuid>.<ext>
  // so the regex below catches them. Fall back to "png" for image
  // assets when the URL has none — server only ingests png/jpeg/webp,
  // and png is the safest default for AssetStore's filename.
  const cleaned = url.split(/[?#]/, 1)[0];
  const m = /\.([a-zA-Z0-9]{2,5})$/.exec(cleaned);
  return m ? m[1].toLowerCase() : 'png';
}

async function downloadBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Asset download failed: ${res.status} ${url}`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Walk a server-shaped Preset, download each unique absolute-URL
 * asset, ingest the bytes content-addressedly, and return both the
 * rewritten preset and the URL→AssetSource map. Sources that already
 * look like `assets/<hash>` (e.g. legacy carry-overs from previous
 * downloads) pass through untouched.
 */
export async function downloadAndIngestPresetAssets(preset: Preset): Promise<{
  preset: Preset;
  urlMap: Map<string, AssetSource>;
}> {
  // Collect unique URLs first so a recipe that references the same
  // asset N times still only triggers one fetch.
  const urls = new Set<string>();
  for (const op of preset.operations) {
    const src = maybeSourceOf(op);
    if (src && isAbsoluteUrl(src)) urls.add(src);
  }
  console.log(`${TAG} translating ${urls.size} unique asset URL(s)`);

  const urlMap = new Map<string, AssetSource>();
  await Promise.all(
    Array.from(urls).map(async (url) => {
      const bytes = await downloadBytes(url);
      const ext = extOfUrl(url);
      const result = await ingestBytes(bytes, ext);
      urlMap.set(url, asAssetSource(result.source));
    }),
  );

  const rewritten: Operation[] = preset.operations.map((op) => {
    const src = maybeSourceOf(op);
    if (!src || !isAbsoluteUrl(src)) return op;
    const mapped = urlMap.get(src);
    if (!mapped) return op;
    return withSource(op, mapped);
  });

  return {
    preset: { ...preset, operations: rewritten },
    urlMap,
  };
}

/**
 * Download and ingest a single image URL, returning the resulting
 * AssetSource. Convenience for thumbnails or any asset that lives
 * outside the recipe.
 */
export async function ingestRemoteUrl(url: string): Promise<AssetSource> {
  const bytes = await downloadBytes(url);
  const ext = extOfUrl(url);
  const result = await ingestBytes(bytes, ext);
  console.log(`${TAG} ingested ${url} → ${result.source}`);
  return asAssetSource(result.source);
}

// ─── Upload direction ───────────────────────────────────────────

const UPLOAD_TAG = '[phosom:upload]';

function extOfAssetSource(src: AssetSource): string {
  const filename = filenameOf(src);
  const dot = filename.lastIndexOf('.');
  if (dot < 0) return 'png';
  return filename.slice(dot + 1).toLowerCase();
}

async function putAssetToPresignedUrl(
  presignedUrl: string,
  fileUri: string,
  contentType: string,
): Promise<void> {
  // Same rationale as upload.ts's putFile: RN's fetch() rejects
  // file:// URIs in release builds, so we stream from disk through
  // expo-file-system's uploadAsync (legacy import — the new module
  // doesn't expose this helper yet).
  const res = await FileSystemLegacy.uploadAsync(presignedUrl, fileUri, {
    httpMethod: 'PUT',
    headers: { 'Content-Type': contentType },
    uploadType: FileSystemLegacy.FileSystemUploadType.BINARY_CONTENT,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(
      `Asset PUT failed: HTTP ${res.status} (${presignedUrl.split('?')[0]})`,
    );
  }
}

/**
 * Upload a single asset (referenced by AssetSource) to S3 and return
 * the CloudFront fileUrl ready to embed in recipeJson or
 * `imageUrl`. Caller chooses the prefix — `FRAMES` for assets that
 * belong to a frame's recipe, `ASSETS` for standalone stickers, etc.
 */
export async function uploadAssetByAssetSource(
  source: AssetSource,
  prefix: 'FRAMES' | 'ASSETS' | 'PHOTOS' = 'FRAMES',
): Promise<string> {
  const localPath = storePathFor(source);
  if (!localPath) {
    throw new Error(`uploadAssetByAssetSource: unresolved source ${source}`);
  }
  if (!new File(localPath).exists) {
    throw new Error(`uploadAssetByAssetSource: missing file at ${localPath}`);
  }
  const ext = extOfAssetSource(source);
  const contentType = contentTypeForExt(ext);
  const { presignedUrl, fileUrl } = await getPresignedUrl(prefix, contentType);
  await putAssetToPresignedUrl(presignedUrl, localPath, contentType);
  console.log(`${UPLOAD_TAG} put ${source} → ${fileUrl}`);
  return fileUrl;
}

/**
 * Upload a thumbnail file by URI (loaded.thumbnailUri from the
 * extract dir, or any local image) and return the CloudFront fileUrl.
 * The call site picks `FRAMES` or `ASSETS` per upload purpose.
 */
export async function uploadFileByUri(
  fileUri: string,
  ext: string,
  prefix: 'FRAMES' | 'ASSETS' | 'PHOTOS' = 'FRAMES',
): Promise<string> {
  if (!new File(fileUri).exists) {
    throw new Error(`uploadFileByUri: missing file at ${fileUri}`);
  }
  const contentType = contentTypeForExt(ext);
  const { presignedUrl, fileUrl } = await getPresignedUrl(prefix, contentType);
  await putAssetToPresignedUrl(presignedUrl, fileUri, contentType);
  console.log(`${UPLOAD_TAG} put ${fileUri} → ${fileUrl}`);
  return fileUrl;
}

/**
 * Walk a locally-built Preset, upload each unique referenced asset
 * once, and return both the rewritten preset and the
 * AssetSource→fileUrl map. The rewritten preset has every drawImage
 * / takeCamera source replaced with the matching CloudFront URL —
 * the right shape for stringifying into recipeJson on POST /frames.
 */
export async function uploadAndRewritePresetAssets(
  preset: Preset,
): Promise<{ preset: Preset; urlMap: Map<AssetSource, string> }> {
  const sources = new Set<AssetSource>();
  for (const op of preset.operations) {
    const src = maybeSourceOf(op);
    if (!src) continue;
    // Only AssetSource-shaped strings need uploading. takeCamera ops
    // saved with a placeholder source can pass through unchanged.
    if (src.startsWith('assets/')) sources.add(asAssetSource(src));
  }
  console.log(`${UPLOAD_TAG} uploading ${sources.size} unique asset(s)`);

  const urlMap = new Map<AssetSource, string>();
  await Promise.all(
    Array.from(sources).map(async (src) => {
      const fileUrl = await uploadAssetByAssetSource(src, 'FRAMES');
      urlMap.set(src, fileUrl);
    }),
  );

  const rewritten: Operation[] = preset.operations.map((op) => {
    const src = maybeSourceOf(op);
    if (!src || !src.startsWith('assets/')) return op;
    const mapped = urlMap.get(asAssetSource(src));
    if (!mapped) return op;
    // Replace AssetSource with the absolute URL. The result is no
    // longer a valid AssetSource (violates the "assets/" prefix
    // invariant) but the value never re-enters local code paths —
    // it's stringified into recipeJson and shipped to the server.
    return { ...op, source: mapped } as Operation;
  });

  return {
    preset: { ...preset, operations: rewritten },
    urlMap,
  };
}
