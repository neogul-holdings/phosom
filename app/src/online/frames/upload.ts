// Publish a locally-built preset to the main server.
//
// The main server doesn't accept a single `.frame.preset` zip; it
// expects each asset to live as its own S3 object referenced by
// CloudFront URL inside the `recipeJson` POST body. The flow:
//
//   1. uploadAndRewritePresetAssets(preset)
//        → walks every drawImage/takeCamera AssetSource, PUTs the
//          asset bytes to a freshly-issued presigned URL, swaps the
//          source for the matching CloudFront fileUrl.
//   2. uploadFileByUri(thumbnailUri)
//        → same dance for the thumbnail.
//   3. createFrame({ title, imageUrl, recipeJson, isPublic, … })
//        → server records the frame metadata and assigns a shareId.
//
// Failures are surfaced as plain Errors; partial uploads (some
// assets succeeded, some didn't) leave orphan S3 objects per the
// MVP migration policy.

import {
  asAssetSource,
  filenameOf,
  type AssetSource,
} from '@/lib/assetSource';
import {
  type DrawImageOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
} from '@/lib/operations';

import { createFrame } from './api';
import type { Frame } from './types';
import {
  uploadAndRewritePresetAssets,
  uploadFileByUri,
} from './translate';

const TAG = '[phosom:upload]';

export type UploadFrameInput = {
  /** Canonical Preset to publish — every drawImage/takeCamera source
      must already be an `assets/<hash>.<ext>` AssetSource. */
  preset: Preset;
  /** Local file URI of the thumbnail (typically loaded.thumbnailUri). */
  thumbnailUri: string;
  /** Visibility. Defaults to PUBLIC at the call site if omitted. */
  isPublic?: 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';
  /** Optional category ids. Empty when omitted. */
  categoryIds?: number[];
  /** Marketplace price (free if omitted). */
  price?: number;
};

function thumbnailExtFromUri(uri: string): string {
  const cleaned = uri.split(/[?#]/, 1)[0];
  const dot = cleaned.lastIndexOf('.');
  if (dot < 0) return 'png';
  return cleaned.slice(dot + 1).toLowerCase();
}

function maybeSourceOf(op: Operation): string | undefined {
  if (op.op === 'drawImage') return (op as DrawImageOp).source;
  if (op.op === 'takeCamera') return (op as TakeCameraOp).source;
  return undefined;
}

/**
 * Publish the preset to the main server. Resolves to the freshly
 * created Frame (with shareId + serverId) so callers can navigate to
 * the newly-published detail screen.
 */
export async function uploadFrame(input: UploadFrameInput): Promise<Frame> {
  const isPublic = input.isPublic ?? 'PUBLIC';
  const title = input.preset.meta.name;
  console.log(`${TAG} uploadFrame title="${title}" isPublic=${isPublic}`);

  // 1. Upload all assets referenced by recipe ops, rewrite sources to
  //    fileUrls. Sanity-check that every recipe source is an
  //    AssetSource — anything else (bare http, file://, …) means the
  //    editor or pack flow shipped a non-canonical source and would
  //    confuse both the rewrite and the server.
  for (const op of input.preset.operations) {
    const src = maybeSourceOf(op);
    if (!src) continue;
    if (!src.startsWith('assets/')) {
      throw new Error(
        `uploadFrame: non-AssetSource in preset.operations: '${src}'`,
      );
    }
    // Touch the AssetSource brand to catch hidden invariant breaks.
    void asAssetSource(src as AssetSource);
    void filenameOf(asAssetSource(src as AssetSource));
  }
  const { preset: rewrittenPreset } = await uploadAndRewritePresetAssets(
    input.preset,
  );

  // 2. Thumbnail upload. The thumbnail file lives in the loader's
  //    extract dir as `thumbnail.png`, but we read its extension off
  //    the URI to stay flexible for callers that hand us a different
  //    image format.
  const thumbExt = thumbnailExtFromUri(input.thumbnailUri);
  const thumbnailFileUrl = await uploadFileByUri(
    input.thumbnailUri,
    thumbExt,
    'FRAMES',
  );

  // 3. Stringify the rewritten preset and finalize on the server.
  const recipeJson = JSON.stringify(rewrittenPreset);
  console.log(`${TAG} POST /frames recipeBytes=${recipeJson.length}`);
  const frame = await createFrame({
    title,
    description: input.preset.meta.description,
    imageUrl: thumbnailFileUrl,
    recipeJson,
    isPublic,
    price: input.price ?? 0,
    categoryIds: input.categoryIds ?? [],
  });
  console.log(`${TAG} uploadFrame done shareId=${frame.id} serverId=${frame.serverId}`);
  return frame;
}
