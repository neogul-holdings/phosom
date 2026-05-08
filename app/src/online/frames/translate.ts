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
// This module is the network-boundary translator (download direction
// only — upload is the symmetric counterpart in Phase 2B-2):
//   1. walk a Preset coming from the server,
//   2. download every absolute-URL asset once,
//   3. ingest the bytes into the AssetStore (dedup happens here),
//   4. hand back a rewritten Preset whose op.source values are
//      AssetSource strings, plus the URL→AssetSource map for any
//      caller that needs to translate a non-recipe asset (thumbnail).
//
// Anonymous downloads work because the main server's CloudFront URLs
// are public — fetch() doesn't need an Authorization header to pull
// asset bytes.

import { asAssetSource, type AssetSource } from '@/lib/assetSource';
import { ingestBytes } from '@/lib/assets/AssetStore';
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
