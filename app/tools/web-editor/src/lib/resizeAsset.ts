// Browser-side counterpart to the RN app's resizeAsset.
//
// Before a drawImage/takeCamera blob is embedded in the .frame.preset
// zip, scale it down to twice the rectangle it actually renders into.
// Stickers and drawings stay PNG to keep their alpha; everything else
// becomes JPEG (quality 0.85) for size.

import type { DrawImageOp, TakeCameraOp } from './operations';

const HEADROOM = 2;
const JPEG_QUALITY = 0.85;

type Op = DrawImageOp | TakeCameraOp;

export type ResizedAsset = {
  blob: Blob;
  /** Extension to use in the archive path (e.g. "jpg" or "png"). */
  ext: string;
};

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지 로드 실패'));
    };
    img.src = url;
  });
}

function blobMime(useJpeg: boolean): { type: string; ext: string } {
  return useJpeg ? { type: 'image/jpeg', ext: 'jpg' } : { type: 'image/png', ext: 'png' };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas.toBlob 실패'))),
      type,
      quality,
    );
  });
}

/**
 * Resize `blob` so that its longest side fits within op.width / op.height
 * scaled by HEADROOM. Falls back to the original blob (with its existing
 * extension) when measurement or rendering fails.
 *
 * Output format mirrors the input — a PNG stays PNG and a JPEG stays
 * JPEG — so users who relied on a PNG's alpha channel for a regular
 * drawImage layer don't lose transparency on save. Stickers and
 * drawings additionally force PNG when the input format is unknown.
 */
export async function resizeBlobForOp(blob: Blob, op: Op): Promise<ResizedAsset> {
  const inputIsJpeg = blob.type === 'image/jpeg';
  const inputIsPng = blob.type === 'image/png';
  const needsAlpha = op.op === 'drawImage' && (op.kind === 'sticker' || op.kind === 'drawing');
  const usePng = inputIsPng || (!inputIsJpeg && needsAlpha);
  const fallbackExt = inputIsJpeg ? 'jpg' : 'png';

  if (!Number.isFinite(op.width) || !Number.isFinite(op.height) || op.width <= 0 || op.height <= 0) {
    return { blob, ext: fallbackExt };
  }
  const targetW = Math.ceil(op.width * HEADROOM);
  const targetH = Math.ceil(op.height * HEADROOM);

  let img: HTMLImageElement;
  try {
    img = await loadImage(blob);
  } catch {
    return { blob, ext: fallbackExt };
  }
  if (img.naturalWidth <= targetW && img.naturalHeight <= targetH) {
    return { blob, ext: fallbackExt };
  }

  const scale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
  const newW = Math.max(1, Math.round(img.naturalWidth * scale));
  const newH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = newW;
  canvas.height = newH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { blob, ext: fallbackExt };
  ctx.drawImage(img, 0, 0, newW, newH);

  const { type, ext } = blobMime(usePng);
  try {
    const out = await canvasToBlob(canvas, type, usePng ? undefined : JPEG_QUALITY);
    return { blob: out, ext };
  } catch (err) {
    console.warn('resizeBlobForOp failed, keeping original', err);
    return { blob, ext: fallbackExt };
  }
}
