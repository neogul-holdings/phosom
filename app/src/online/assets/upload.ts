// Two-step publish flow for user-created stickers:
//   1. PUT the sticker bytes to a presigned S3 URL (prefix=ASSETS).
//   2. POST /assets with the resulting CloudFront URL + metadata.
//
// Mirrors the frame upload pattern in frames/upload.ts but operates on
// a single image file rather than a multi-asset preset archive — the
// sticker is the recipe.

import { uploadFileByUri } from '../frames/translate';

import { createAsset, type AssetItem, type AssetVisibility } from './api';

const TAG = '[phosom:assets]';

export type PublishStickerInput = {
  /** Local file URI of the sticker bytes. AssetStore's resolved path
     for a content-addressed source works directly here. */
  fileUri: string;
  /** Used to negotiate the right Content-Type with the presigned URL
     issuer. Sticker creator currently always emits PNG. */
  ext: string;
  title: string;
  description?: string;
  isPublic: AssetVisibility;
  /** Optional. Empty / undefined → server stores asset without any
      category tag (the user can still find it via search / mine list,
      just not under a tag filter). Up to MAX_ASSET_CATEGORY_SELECT
      enforced at the call site. */
  categoryIds?: number[];
};

/**
 * Upload a sticker image to S3 and register it as a server asset.
 * Returns the freshly-created AssetItem so the caller can show the
 * tile or navigate to a detail screen.
 */
export async function publishSticker(input: PublishStickerInput): Promise<AssetItem> {
  console.log(
    `${TAG} publish requested title="${input.title}" isPublic=${input.isPublic} categories=[${(input.categoryIds ?? []).join(',')}]`,
  );
  const fileUrl = await uploadFileByUri(input.fileUri, input.ext, 'ASSETS');
  console.log(`${TAG} put ok → ${fileUrl}`);
  const asset = await createAsset({
    title: input.title,
    description: input.description,
    imageUrl: fileUrl,
    isPublic: input.isPublic,
    categoryIds: input.categoryIds,
  });
  console.log(`${TAG} publish ok id=${asset.id}`);
  return asset;
}
