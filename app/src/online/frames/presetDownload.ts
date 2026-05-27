// Resolve a server-hosted frame to a local `.frame.preset` zip on disk
// so it can be passed to {@link loadPreset} like any bundled asset.
//
// The main server doesn't return a single zip — it returns recipeJson
// + a thumbnail URL, with every drawImage/takeCamera source pointing
// at a CloudFront URL. This module is the network-boundary that turns
// that representation into the canonical zip the rest of the app
// understands.
//
// Steps for a cache miss:
//   1. GET /api/v1/frames/{shareId} → metadata + recipeJson (parsed
//      to a Preset).
//   2. Hand the Preset to translate.ts which downloads each unique
//      asset URL once, ingests the bytes content-addressedly, and
//      returns a rewritten preset with `assets/<hash>` sources.
//   3. Ingest the thumbnail URL into the AssetStore as well so
//      packPreset can read its bytes back.
//   4. Override preset.meta with server-authoritative fields (id =
//      shareId, name = title, author, …) and packPreset writes the
//      final zip into the cache directory and pins assets under
//      `server-frame:<shareId>`.
//
// Anonymous downloads work because CloudFront URLs are public; no
// auth header is attached to the asset fetch. The server detail
// fetch is also `permitAll` for public/link-only frames per the
// backend's SecurityConfig.

import { Directory, File, Paths } from 'expo-file-system';

import { request } from '../http/client';

import { hashOfAssetSource } from '@/lib/assetSource';
import { gcAssets, ownerForPreset, unpinOwner } from '@/lib/assets/AssetStore';
import { getCanvasOp } from '@/lib/operations';
import type { Preset } from '@/lib/operations';
import { packPreset } from '@/lib/preset';
import { SERVER_CACHE_DIR } from '@/lib/paths';

import { downloadAndIngestPresetAssets, ingestRemoteUrl } from './translate';

const TAG = '[phosom:download]';
const SCHEMA_VERSION = '1.0.0';

// Server-side detail DTO. Kept local instead of imported from api.ts
// to avoid a circular dependency (api.ts re-exports things this module
// indirectly contributes to via @/online).
type ServerFrameDetail = {
  id: number;
  shareId: string;
  title: string;
  description: string | null;
  imageUrl: string;
  recipeJson: string;
  isPublic: string;
  createdAt: string;
  creator: {
    id: number;
    nickname: string;
    profileImageUrl: string | null;
  };
};

function cacheDir(): Directory {
  return new Directory(SERVER_CACHE_DIR);
}

function cacheFile(shareId: string): File {
  return new File(cacheDir(), `${shareId}.frame.preset`);
}

function ensureCacheDir(): void {
  const dir = cacheDir();
  if (!dir.exists) dir.create({ intermediates: true });
}

function ingestedAssetPath(source: string): string {
  // packPreset's thumbnailUri parameter wants a file URI it can read
  // bytes from. Translate an `assets/<hash>.<ext>` AssetSource back
  // into the on-disk URI that AssetStore wrote it to. Mirrors
  // AssetStore.ASSETS_DIR (documentDirectory + 'assets/').
  if (!hashOfAssetSource(source as never)) {
    throw new Error(`ingestedAssetPath: not a content-addressed source: ${source}`);
  }
  const filename = source.slice('assets/'.length);
  return `${Paths.document.uri}assets/${filename}`;
}

/**
 * Resolve a server frame (by shareId) to a local preset zip URI. First
 * call hits the server + every referenced asset URL; subsequent calls
 * with the cache file present return it without any network I/O.
 */
export async function resolveServerPresetUri(shareId: string): Promise<string> {
  ensureCacheDir();
  const dest = cacheFile(shareId);
  // A valid .frame.preset zip is always > 1KB (manifest + thumbnail).
  // A partially-written file from an app kill mid-download passes
  // size > 0 but won't meet this lower bound — treat it as a cache miss
  // so it gets re-downloaded.
  if (dest.exists && dest.size >= 1024) {
    console.log(`${TAG} cache hit shareId=${shareId} size=${dest.size}`);
    return dest.uri;
  }
  if (dest.exists && dest.size > 0) {
    console.warn(`${TAG} cache corruption shareId=${shareId} size=${dest.size} — re-downloading`);
    dest.delete();
  }
  console.log(`${TAG} cache miss shareId=${shareId} — downloading`);

  // 1. Detail metadata. Public endpoint — explicitly disable auth so a
  //    stale access token doesn't trigger an unnecessary 401→refresh cycle
  //    on a permitAll endpoint.
  const detail = await request<ServerFrameDetail>(
    `/api/v1/frames/${encodeURIComponent(shareId)}`,
    { auth: false },
  );

  // 2. recipeJson → Preset. The server stores this verbatim from the
  //    upload; if it parses cleanly, the structure already matches our
  //    Preset type. Validate required fields so a corrupted document
  //    surfaces early with a clear message rather than deep in packPreset.
  let recipePreset: Preset;
  try {
    recipePreset = JSON.parse(detail.recipeJson) as Preset;
  } catch (e) {
    throw new Error(
      `Invalid recipeJson for shareId=${shareId}: ${(e as Error).message}`,
    );
  }
  if (!recipePreset.meta || typeof recipePreset.meta.id !== 'string') {
    throw new Error(
      `Malformed recipeJson for shareId=${shareId}: missing meta.id`,
    );
  }
  if (!Array.isArray(recipePreset.operations) || recipePreset.operations.length === 0) {
    throw new Error(
      `Malformed recipeJson for shareId=${shareId}: missing or empty operations`,
    );
  }
  console.log(`${TAG} recipe parsed ops=${recipePreset.operations.length}`);

  // 3. Translate every absolute-URL asset → AssetStore + rewrite ops
  //    to point at `assets/<hash>`. Same dedup applies thumbnails.
  const { preset: rewrittenPreset } = await downloadAndIngestPresetAssets(recipePreset);
  const thumbnailSource = await ingestRemoteUrl(detail.imageUrl);
  const thumbnailPath = ingestedAssetPath(thumbnailSource);

  // 4. Compose meta. The cached zip's internal id is the shareId so
  //    loadPreset's extract dir doesn't collide with a local user
  //    preset of the same id (which can't happen given the formats,
  //    but the invariant keeps it safe regardless).
  const canvas = getCanvasOp(rewrittenPreset);
  const meta = {
    ...recipePreset.meta,
    id: shareId,
    name: detail.title,
    description: detail.description ?? recipePreset.meta?.description ?? '',
    createdAt: Date.parse(detail.createdAt) || Date.now(),
    updatedAt: Date.now(),
    author: detail.creator.nickname,
    schemaVersion: recipePreset.meta?.schemaVersion ?? SCHEMA_VERSION,
    thumbnail: 'thumbnail.png',
  };
  const presetForPack: Preset = {
    meta,
    operations: rewrittenPreset.operations,
  };

  console.log(
    `${TAG} packing zip shareId=${shareId} canvas=${canvas?.width ?? '?'}x${canvas?.height ?? '?'}`,
  );
  const outPath = await packPreset({
    preset: presetForPack,
    thumbnailUri: thumbnailPath,
    outDir: SERVER_CACHE_DIR,
    skipIndex: true,
  });

  console.log(`${TAG} cache populated shareId=${shareId}`);
  return outPath;
}

/** True when we already have the preset bytes for this server frame on disk. */
export function hasCachedServerPreset(shareId: string): boolean {
  const dest = cacheFile(shareId);
  return dest.exists && dest.size >= 1024;
}

/**
 * Cache-only counterpart to {@link resolveServerPresetUri}: returns the
 * local file URI when the preset bytes are already on disk, or null
 * otherwise. Never touches the network — use this on the detail screen
 * where the user has not yet pressed the explicit download button.
 */
export function getCachedServerPresetUri(shareId: string): string | null {
  const dest = cacheFile(shareId);
  if (dest.exists && dest.size >= 1024) return dest.uri;
  if (dest.exists && dest.size > 0) dest.delete();
  return null;
}

/** Drop the cached preset for a shareId — used when a user wants a fresh copy. */
export async function invalidateCachedPreset(shareId: string): Promise<void> {
  const dest = cacheFile(shareId);
  if (dest.exists) dest.delete();
  await unpinOwner(ownerForPreset(shareId)).catch((err) => {
    console.warn(`${TAG} invalidate: unpinOwner failed for shareId=${shareId}`, err);
  });
  await gcAssets().catch((err) => {
    console.warn(`${TAG} invalidate: gcAssets failed for shareId=${shareId}`, err);
  });
}
