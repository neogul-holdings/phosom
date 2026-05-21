// Downsample image assets before they get baked into a .frame.preset.
//
// A drawImage op records the asset's display rectangle in canvas pixels.
// Storing pixels far beyond that rectangle just bloats the archive — a
// 3000x3000 photo used as a 1000x1000 background renders identically
// after being shrunk to 2000x2000 and adds 60%+ savings on download size.
//
// The factor 2 keeps headroom for high-DPI rendering and modest user
// resizes after the fact while still yielding a meaningful reduction
// for typical phone-camera inputs.
//
// Output format honours the input: PNG stays PNG so a user-uploaded
// transparent image keeps its alpha channel. Stickers/drawings stay
// PNG even when the input format is unknown.
//
// The function expects a file:// (or otherwise expo-file-system /
// ImageManipulator readable) URI. Bundled drawable-resource URIs need
// to be materialized upstream — see stickerAssets.stickerUri.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image } from 'react-native';

import { asFileUri, type FileUri } from './fileUri';
import type { DrawImageOp } from './operations';

const HEADROOM = 2;

function isJpegUri(uri: string): boolean {
  return /\.(jpe?g)(\?|$)/i.test(uri);
}

function isPngUri(uri: string): boolean {
  return /\.png(\?|$)/i.test(uri);
}

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

/**
 * Pure: decide the target dimensions for the resize, or null if the
 * source already fits inside the op's display footprint × HEADROOM.
 */
function pickResizeDims(
  srcDims: { width: number; height: number },
  op: DrawImageOp,
): { width: number; height: number } | null {
  if (!Number.isFinite(op.width) || !Number.isFinite(op.height)) return null;
  if (op.width <= 0 || op.height <= 0) return null;
  const targetW = Math.ceil(op.width * HEADROOM);
  const targetH = Math.ceil(op.height * HEADROOM);
  if (srcDims.width <= targetW && srcDims.height <= targetH) return null;
  const scale = Math.min(targetW / srcDims.width, targetH / srcDims.height);
  return {
    width: Math.max(1, Math.round(srcDims.width * scale)),
    height: Math.max(1, Math.round(srcDims.height * scale)),
  };
}

/**
 * Pure: decide the encoding for the resized output. Preserves PNG
 * alpha for sources that need it; falls through to JPEG for opaque
 * photos so the archive stays small.
 */
function pickEncoding(uri: string, op: DrawImageOp): { format: SaveFormat; compress: number } {
  const inputIsJpeg = isJpegUri(uri);
  const inputIsPng = isPngUri(uri);
  const needsAlpha = op.kind === 'sticker' || op.kind === 'drawing';
  const usePng = inputIsPng || (!inputIsJpeg && needsAlpha);
  return usePng
    ? { format: SaveFormat.PNG, compress: 1 }
    : { format: SaveFormat.JPEG, compress: 0.85 };
}

/**
 * If `uri` is appreciably larger than `op` will ever display, return a
 * resized copy. Otherwise return `uri` unchanged. Errors fall back to
 * the original uri so a measurement glitch never blocks a save.
 */
export async function resizeAssetForPack(uri: FileUri, op: DrawImageOp): Promise<FileUri> {
  let srcDims: { width: number; height: number };
  try {
    srcDims = await getImageSize(uri);
  } catch {
    return uri;
  }

  const target = pickResizeDims(srcDims, op);
  if (!target) return uri;

  try {
    const result = await ImageManipulator.manipulate(uri)
      .resize(target)
      .renderAsync()
      .then((r) => r.saveAsync(pickEncoding(uri, op)));
    return asFileUri(result.uri);
  } catch (err) {
    console.warn('resizeAssetForPack failed, keeping original', err);
    return uri;
  }
}
