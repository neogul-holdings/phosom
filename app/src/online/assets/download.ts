// Pull a server-hosted asset (typically a sticker) into the local
// AssetStore. Mirrors the recipe-level download path in
// frames/translate.ts but operates on a single CDN URL — server assets
// are referenced by a single imageUrl, not a recipeJson, so the
// pipeline is simpler.
//
// The flow is: fetch bytes → ingestBytes (content-addressed dedup) →
// hand back the resolved file URI. The caller (StickerTool) then
// passes that URI to the existing addSticker flow, which will
// re-ingest as a no-op (the bytes are already keyed in the store).

import { ingestBytes, storePathFor } from '@/lib/assets/AssetStore';
import { asAssetSource, type AssetSource } from '@/lib/assetSource';

const TAG = '[phosom:assets]';

function extOfUrl(url: string): string {
  const cleaned = url.split(/[?#]/, 1)[0];
  const m = /\.([a-zA-Z0-9]{2,5})$/.exec(cleaned);
  return m ? m[1].toLowerCase() : 'png';
}

export type IngestedAsset = {
  source: AssetSource;
  /** Resolved file:// URI of the ingested bytes, ready for ExpoImage
     or for handing back into addSticker(). */
  uri: string;
};

/**
 * Download an asset URL, ingest the bytes content-addressedly, and
 * return both the canonical AssetSource and the resolved file URI.
 * Idempotent: subsequent calls for the same bytes hit the existing
 * store entry without re-writing the file.
 */
export async function downloadAndIngestAsset(url: string): Promise<IngestedAsset> {
  console.log(`${TAG} download ${url}`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Asset download failed: ${res.status} ${url}`);
  }
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const ext = extOfUrl(url);
  const result = await ingestBytes(bytes, ext);
  const source = asAssetSource(result.source);
  const path = storePathFor(source);
  if (!path) {
    // ingestBytes always returns a content-addressed source, so this
    // would be a programming error in the AssetStore itself.
    throw new Error(`downloadAndIngestAsset: store path missing for ${source}`);
  }
  console.log(`${TAG} ingested ${url} → ${source}`);
  return { source, uri: path };
}
