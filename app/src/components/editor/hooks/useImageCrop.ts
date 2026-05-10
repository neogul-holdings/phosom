// Cropping flow for the currently selected drawImage op.
//
// We pop the OS-level cropper through react-native-image-crop-picker's
// openCropper instead of the old Reanimated CropModal because the
// custom crop math didn't line up with the manipulator output on this
// SDK build.
//
// After cropping we resize the bbox to match the new image's aspect.
// DrawImage uses contentFit: 'fill' so a cropped tall slice dropped
// into the original square bbox would visibly squish — we keep the
// bbox centred and shrink the off-axis side to the largest box with
// the new aspect that fits inside the previous footprint.

import { useCallback } from 'react';
import ImageCropPicker from 'react-native-image-crop-picker';

import { resolveAssetSource } from '@/lib/assetResolve';
import { ingestAsset } from '@/lib/assets/AssetStore';
import { alertActionFailed } from '@/lib/dialogs';
import { asFileUri } from '@/lib/fileUri';
import { DrawImageOp, Operation } from '@/lib/operations';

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
      if (result?.path) {
        // Ingest the cropped output so op.source stays canonical.
        const ingested = await ingestAsset(asFileUri(result.path));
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
        updateOp(targetId, {
          source: ingested.source,
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
        } satisfies Partial<DrawImageOp>);
      }
    } catch (e) {
      if ((e as { code?: string } | null)?.code !== 'E_PICKER_CANCELLED') {
        alertActionFailed('자르기 실패', e);
      }
    }
  }, [selectedOp, extractDir, updateOp]);

  return { openCropForSelection };
}
