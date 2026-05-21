// Skia helpers for drawing image-shaped ops (drawImage / takeCamera).
//
// `withCenteredTransform` is shared with the text op helper because both
// need the same translate+rotate-around-center setup; export it here as
// the canonical home (image ops were the first caller).
//
// Image fit:
//   - 'cover'  — used by background drawImage ops; samples the image
//                cropped to the bbox aspect, centered.
//   - 'fill'   — used by every other drawImage op and all takeCamera
//                slots; stretches the source rect to the bbox so the
//                user-resized footprint is honoured.

import {
  FilterMode,
  MipmapMode,
  Skia,
  type SkCanvas,
  type SkImage,
} from '@shopify/react-native-skia';

import { type DrawImageOp, type TakeCameraOp } from '@/lib/operations';

/**
 * Wrap a draw call with a translate+rotate transform centered on the bbox,
 * so the inner draw can use (0,0)-(w,h) local coordinates regardless of
 * rotation.
 */
export function withCenteredTransform(
  canvas: SkCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  rotation: number,
  draw: () => void,
) {
  canvas.save();
  if (rotation) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    canvas.translate(cx, cy);
    canvas.rotate(rotation, 0, 0);
    canvas.translate(-w / 2, -h / 2);
  } else {
    canvas.translate(x, y);
  }
  draw();
  canvas.restore();
}

function drawImageWithFit(
  canvas: SkCanvas,
  image: SkImage,
  bboxW: number,
  bboxH: number,
  fit: 'cover' | 'fill',
  opacity: number,
) {
  const sw = image.width();
  const sh = image.height();
  let src;
  if (fit === 'fill') {
    src = Skia.XYWHRect(0, 0, sw, sh);
  } else {
    const scale = Math.max(bboxW / sw, bboxH / sh);
    const cropW = bboxW / scale;
    const cropH = bboxH / scale;
    src = Skia.XYWHRect((sw - cropW) / 2, (sh - cropH) / 2, cropW, cropH);
  }
  const dst = Skia.XYWHRect(0, 0, bboxW, bboxH);
  const paint = Skia.Paint();
  paint.setAlphaf(opacity);
  // High-quality bilinear + mipmaps so 12MP downsamples cleanly into the
  // typically smaller bbox.
  canvas.drawImageRectOptions(image, src, dst, FilterMode.Linear, MipmapMode.Linear, paint);
}

export function drawDrawImageOp(canvas: SkCanvas, op: DrawImageOp, image: SkImage) {
  const fit: 'cover' | 'fill' = op.kind === 'background' ? 'cover' : 'fill';
  const opacity = op.opacity ?? 1;
  withCenteredTransform(canvas, op.x, op.y, op.width, op.height, op.rotation ?? 0, () => {
    drawImageWithFit(canvas, image, op.width, op.height, fit, opacity);
  });
}

export function drawTakeCameraOp(canvas: SkCanvas, op: TakeCameraOp, image: SkImage) {
  withCenteredTransform(canvas, op.x, op.y, op.width, op.height, op.rotation ?? 0, () => {
    drawImageWithFit(canvas, image, op.width, op.height, 'cover', 1);
  });
}
