export const MIN_CROP = 48;
export type Corner = 'tl' | 'tr' | 'bl' | 'br';
export const CORNER_SIGN: Record<Corner, { sx: number; sy: number }> = {
  tl: { sx: -1, sy: -1 },
  tr: { sx: 1, sy: -1 },
  bl: { sx: -1, sy: 1 },
  br: { sx: 1, sy: 1 },
};

export const ASPECT_PRESETS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'free', label: '자유', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

/** Fit (w × h) into (boxW × boxH), preserving aspect ratio. */
export function fitToBox(w: number, h: number, boxW: number, boxH: number) {
  const ratio = w / h;
  const boxRatio = boxW / boxH;
  if (ratio > boxRatio) return { w: boxW, h: boxW / ratio };
  return { w: boxH * ratio, h: boxH };
}

export type CropPixelInput = {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  stageW: number;
  stageH: number;
  fitW: number;
  fitH: number;
  origW: number;
  origH: number;
  imgTx: number;
  imgTy: number;
  imgScale: number;
};

/** Map stage-space crop rect back to original image pixel coordinates. */
export function cropRectToImagePixels(i: CropPixelInput) {
  const originNormX = (i.cropX - i.stageW / 2 - i.imgTx) / (i.fitW * i.imgScale) + 0.5;
  const originNormY = (i.cropY - i.stageH / 2 - i.imgTy) / (i.fitH * i.imgScale) + 0.5;
  const widthNorm = i.cropW / (i.fitW * i.imgScale);
  const heightNorm = i.cropH / (i.fitH * i.imgScale);

  const originX = Math.max(0, Math.round(originNormX * i.origW));
  const originY = Math.max(0, Math.round(originNormY * i.origH));
  const width = Math.max(1, Math.min(Math.round(widthNorm * i.origW), i.origW - originX));
  const height = Math.max(1, Math.min(Math.round(heightNorm * i.origH), i.origH - originY));
  return { originX, originY, width, height };
}
