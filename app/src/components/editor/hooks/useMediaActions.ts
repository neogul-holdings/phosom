import * as ImagePicker from 'expo-image-picker';
import { useCallback } from 'react';
import { Image as RNImage } from 'react-native';

import { ingestAsset } from '@/lib/assets/AssetStore';
import { asFileUri } from '@/lib/fileUri';
import { CreateCanvasOp, DrawImageOp, Operation, TakeCameraOp, uid } from '@/lib/operations';

/**
 * Best-effort intrinsic dimensions for a local file URI. Returns null
 * when the platform can't decode the image; callers fall back to a
 * square placement in that case so the editor never blocks on this.
 */
function getIntrinsicSize(uri: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    RNImage.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve(null),
    );
  });
}

type Params = {
  canvasOp: CreateCanvasOp;
  currentOps: Operation[];
  addOp: (op: Operation) => void;
};

/** Image / camera / sticker / slot add actions shared by the editor. */
export function useMediaActions({ canvasOp, currentOps, addOp }: Params) {
  const addPhotoSlot = useCallback(() => {
    const slots = currentOps.filter((o) => o.op === 'takeCamera') as TakeCameraOp[];
    addOp({
      op: 'takeCamera',
      id: uid('slot'),
      slot: slots.length,
      x: canvasOp.width * 0.2,
      y: canvasOp.height * 0.2,
      width: canvasOp.width * 0.6,
      height: canvasOp.height * 0.4,
      rotation: 0,
    });
  }, [canvasOp, currentOps, addOp]);

  const takePhoto = useCallback(async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({ quality: 0.9, allowsEditing: false });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    // Ingest into the content-addressed store so op.source enters
    // editor state already as an AssetSource. The transient file URI
    // never lands on the preset.
    const ingested = await ingestAsset(asFileUri(asset.uri));
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: ingested.source,
      kind: 'image',
      x: canvasOp.width * 0.25,
      y: canvasOp.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  }, [canvasOp, addOp]);

  const pickImage = useCallback(async (kind: DrawImageOp['kind'] = 'image') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const ingested = await ingestAsset(asFileUri(asset.uri));
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: ingested.source,
      kind,
      x: canvasOp.width * 0.25,
      y: canvasOp.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  }, [canvasOp, addOp]);

  const addSticker = useCallback(
    async (uri: string) => {
      // The caller may pass a transient file URI (gallery pick) or an
      // already-ingested store path. Ingest unconditionally — store is
      // content-addressed so re-ingest is a no-op for matching bytes,
      // and either way op.source ends up as a canonical AssetSource.
      const ingested = await ingestAsset(asFileUri(uri));
      // Anchor the sticker's longer side to a fixed slice of the canvas
      // (25% of the canvas width) and derive the shorter side from the
      // image's intrinsic aspect. Falls back to a square when the
      // dimensions can't be probed — same behaviour as the previous
      // implementation, but only as a defensive last resort.
      const longSide = canvasOp.width * 0.25;
      const dims = await getIntrinsicSize(uri);
      const aspect = dims && dims.width > 0 && dims.height > 0 ? dims.width / dims.height : 1;
      const width = aspect >= 1 ? longSide : longSide * aspect;
      const height = aspect >= 1 ? longSide / aspect : longSide;
      addOp({
        op: 'drawImage',
        id: uid('sticker'),
        source: ingested.source,
        kind: 'sticker',
        x: (canvasOp.width - width) / 2,
        y: (canvasOp.height - height) / 2,
        width,
        height,
        rotation: 0,
      });
    },
    [canvasOp, addOp],
  );

  return { addPhotoSlot, takePhoto, pickImage, addSticker };
}
