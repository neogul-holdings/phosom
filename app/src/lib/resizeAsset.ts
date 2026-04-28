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

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image } from 'react-native';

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
 * If `uri` is appreciably larger than `op` will ever display, return a
 * resized copy. Otherwise return `uri` unchanged. Errors fall back to the
 * original uri so a measurement glitch never blocks a save.
 *
 * Stickers and drawings are written as PNG to preserve transparency;
 * everything else (photos, backgrounds) goes out as JPEG.
 */
export async function resizeAssetForPack(uri: string, op: DrawImageOp): Promise<string> {
  if (!Number.isFinite(op.width) || !Number.isFinite(op.height)) return uri;
  if (op.width <= 0 || op.height <= 0) return uri;
  const targetW = Math.ceil(op.width * HEADROOM);
  const targetH = Math.ceil(op.height * HEADROOM);

  let dims: { width: number; height: number };
  try {
    dims = await getImageSize(uri);
  } catch {
    return uri;
  }
  if (dims.width <= targetW && dims.height <= targetH) return uri;

  const scale = Math.min(targetW / dims.width, targetH / dims.height);
  const newW = Math.max(1, Math.round(dims.width * scale));
  const newH = Math.max(1, Math.round(dims.height * scale));

  const inputIsJpeg = isJpegUri(uri);
  const inputIsPng = isPngUri(uri);
  const needsAlpha = op.kind === 'sticker' || op.kind === 'drawing';
  // Preserve the source's encoding so PNG inputs keep their alpha. We
  // only fall through to PNG by default when the input format is
  // ambiguous and the layer kind suggests transparency.
  const usePng = inputIsPng || (!inputIsJpeg && needsAlpha);
  try {
    const result = await ImageManipulator.manipulate(uri)
      .resize({ width: newW, height: newH })
      .renderAsync()
      .then((r) =>
        r.saveAsync({
          format: usePng ? SaveFormat.PNG : SaveFormat.JPEG,
          compress: usePng ? 1 : 0.85,
        }),
      );
    return result.uri;
  } catch (err) {
    console.warn('resizeAssetForPack failed, keeping original', err);
    return uri;
  }
}
