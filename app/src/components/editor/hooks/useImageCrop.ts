// Cropping flow for the currently selected drawImage op.
//
// react-native-image-crop-picker's openCropper (uCrop on Android) drives
// the freeform crop UI, but its output PNG flattens transparency to
// black — uCrop has no alpha-preserving output mode. So we treat the
// library as a *UI for crop coordinates only*: take the `cropRect` it
// returns and run the actual pixel cut through expo-image-manipulator
// against the original PNG. That keeps the alpha channel intact for
// transparent stickers (the visible bug was a once-transparent sticker
// becoming a black rectangle after a crop).
//
// After cropping we resize the bbox to match the new image's aspect.
// DrawImage uses contentFit: 'fill' so a cropped tall slice dropped
// into the original square bbox would visibly squish — we keep the
// bbox centred and shrink the off-axis side to the largest box with
// the new aspect that fits inside the previous footprint.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useCallback } from 'react';
import ImageCropPicker from 'react-native-image-crop-picker';

import { resolveAssetSource } from '@/lib/assetResolve';
import { ingestAsset } from '@/lib/assets/AssetStore';
import { alertActionFailed } from '@/lib/dialogs';
import { asFileUri } from '@/lib/fileUri';
import { DrawImageOp, Operation } from '@/lib/operations';

const TAG = '[phosom:editor]';

type Args = {
  /** Current selection from the editor body — only drawImage ops trigger
      the crop dialog; everything else is a no-op. */
  selectedOp: Operation | null;
  /** Extract dir for the active preset; needed by resolveAssetSource
      when op.source is a relative AssetSource ("assets/<filename>"). */
  extractDir?: string;
  /** useOpMutations.updateOp — rewrites op.source to the cropped
      AssetSource and patches x/y/width/height to the new bbox. */
  updateOp: (id: string, patch: Partial<Operation>) => void;
};

export type ImageCropController = {
  openCropForSelection: () => Promise<void>;
};

/**
 * Re-crop the original image via expo-image-manipulator using the
 * cropRect the picker observed. Output is forced to PNG so the alpha
 * channel survives — JPEG/uCrop would flatten it to black.
 *
 * Returns the file URI of the freshly cropped PNG, or null when the
 * picker didn't return a usable cropRect (older platform/library combos
 * occasionally omit it; we fall back to the picker's flattened output
 * in that case).
 */
async function reCropPreservingAlpha(args: {
  originalUri: string;
  cropRect: { x: number; y: number; width: number; height: number };
}): Promise<string | null> {
  const { originalUri, cropRect } = args;
  if (cropRect.width <= 0 || cropRect.height <= 0) return null;
  console.log(
    `${TAG} alpha-safe re-crop start origin=${originalUri} ` +
      `rect=${cropRect.x},${cropRect.y},${cropRect.width}x${cropRect.height}`,
  );
  const ctx = ImageManipulator.manipulate(originalUri).crop({
    originX: cropRect.x,
    originY: cropRect.y,
    width: cropRect.width,
    height: cropRect.height,
  });
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.PNG,
    compress: 1,
  });
  console.log(`${TAG} alpha-safe re-crop ok → ${saved.uri}`);
  return saved.uri;
}

export function useImageCrop({ selectedOp, extractDir, updateOp }: Args): ImageCropController {
  const openCropForSelection = useCallback(async () => {
    if (!selectedOp || selectedOp.op !== 'drawImage') return;
    const targetId = selectedOp.id;
    const opSource = (selectedOp as DrawImageOp).source;
    if (!opSource) return;
    // ImageCropPicker needs a file URI; resolve the AssetSource first.
    let cropperPath: string;
    try {
      cropperPath = resolveAssetSource(opSource, { extractDir });
    } catch {
      return;
    }
    const prevW = (selectedOp as DrawImageOp).width;
    const prevH = (selectedOp as DrawImageOp).height;
    const prevX = (selectedOp as DrawImageOp).x;
    const prevY = (selectedOp as DrawImageOp).y;
    try {
      console.log(`${TAG} crop open id=${targetId} src=${cropperPath}`);
      const result = await ImageCropPicker.openCropper({
        path: cropperPath,
        mediaType: 'photo',
        freeStyleCropEnabled: true,
        compressImageQuality: 0.95,
        includeExif: false,
        cropperToolbarTitle: '자르기',
        cropperChooseText: '완료',
        cropperCancelText: '취소',
      });
      if (!result?.path) return;
      // cropRect lives on the result type — exposed by both Android (uCrop)
      // and iOS code paths in recent library versions. Cast through `any`
      // because the @types declarations omit it.
      const rawRect = (result as { cropRect?: { x: number; y: number; width: number; height: number } })
        .cropRect;
      let cropOutputUri = result.path;
      let usedAlphaSafe = false;
      if (rawRect) {
        try {
          const alphaUri = await reCropPreservingAlpha({
            originalUri: cropperPath,
            cropRect: rawRect,
          });
          if (alphaUri) {
            cropOutputUri = alphaUri;
            usedAlphaSafe = true;
          }
        } catch (err) {
          // Best-effort. If manipulator fails we fall back to the
          // picker's flattened output rather than block the whole crop.
          console.warn(`${TAG} alpha-safe re-crop failed; using picker output`, err);
        }
      } else {
        console.warn(
          `${TAG} crop missing cropRect on result — alpha may be lost (id=${targetId})`,
        );
      }
      // Ingest the (preferred alpha-safe) output so op.source stays canonical.
      const ingested = await ingestAsset(asFileUri(cropOutputUri));
      const newAspect =
        result.width > 0 && result.height > 0 ? result.width / result.height : prevW / prevH;
      // Largest box with newAspect that fits inside the previous bbox.
      const prevAspect = prevW / prevH;
      let nextW: number;
      let nextH: number;
      if (newAspect > prevAspect) {
        nextW = prevW;
        nextH = prevW / newAspect;
      } else {
        nextH = prevH;
        nextW = prevH * newAspect;
      }
      const nextX = prevX + (prevW - nextW) / 2;
      const nextY = prevY + (prevH - nextH) / 2;
      console.log(
        `${TAG} crop ok id=${targetId} alphaSafe=${usedAlphaSafe} source=${ingested.source}`,
      );
      updateOp(targetId, {
        source: ingested.source,
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
      } satisfies Partial<DrawImageOp>);
    } catch (e) {
      if ((e as { code?: string } | null)?.code !== 'E_PICKER_CANCELLED') {
        console.warn(`${TAG} crop failed id=${targetId}`, e);
        alertActionFailed('자르기 실패', e);
      }
    }
  }, [selectedOp, extractDir, updateOp]);

  return { openCropForSelection };
}
