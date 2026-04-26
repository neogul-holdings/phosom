import * as ImagePicker from 'expo-image-picker';
import { useCallback } from 'react';

import { CreateCanvasOp, DrawImageOp, Operation, TakeCameraOp, uid } from '@/lib/operations';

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
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: asset.uri,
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
    const w = canvasOp.width * 0.5;
    const h = (w * (asset.height || 1)) / (asset.width || 1);
    addOp({
      op: 'drawImage',
      id: uid('img'),
      source: asset.uri,
      kind,
      x: canvasOp.width * 0.25,
      y: canvasOp.height * 0.25,
      width: w,
      height: h,
      rotation: 0,
    });
  }, [canvasOp, addOp]);

  const addSticker = useCallback((uri: string) => {
    const size = canvasOp.width * 0.25;
    addOp({
      op: 'drawImage',
      id: uid('sticker'),
      source: uri,
      kind: 'sticker',
      x: canvasOp.width * 0.375,
      y: canvasOp.height * 0.375,
      width: size,
      height: size,
      rotation: 0,
    });
  }, [canvasOp, addOp]);

  return { addPhotoSlot, takePhoto, pickImage, addSticker };
}
