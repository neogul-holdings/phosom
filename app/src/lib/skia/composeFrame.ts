// Off-screen Skia compositor for camera-session save output.
//
// Renders the preset's operation list into a Surface sized to the canvas's
// native logical pixels (e.g. 1080x1440), so source camera photos are sampled
// directly from their full resolution into the final PNG. This replaces the
// previous react-native-view-shot capture, which was bound to display size.
//
// Layering follows operation order: createCanvas first (background fill),
// then drawImage / drawText / takeCamera in z-order. Transforms rotate
// around the bbox center; image fit honors the same 'cover' / 'fill' rules
// as on-screen rendering (background uses cover, everything else fills).

import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import {
  FilterMode,
  FontWeight,
  ImageFormat,
  MipmapMode,
  PaintStyle,
  Skia,
  TextAlign,
  type SkCanvas,
  type SkImage,
  type SkParagraphStyle,
  type SkTextStyle,
} from '@shopify/react-native-skia';

import {
  type ResolveCtx,
  resolveAssetSource,
} from '@/lib/assetResolve';
import { asAssetSource, isAssetSource } from '@/lib/assetSource';
import {
  type DrawImageOp,
  type DrawTextOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
  getCanvas,
  getRenderOps,
} from '@/lib/operations';
import { ensureFontsByFamily } from '@/lib/fonts/fontLoader';
import { getSkiaFontProvider, isSkiaFontRegistered } from '@/lib/fonts/skiaFontProvider';

import { loadSkiaImage } from './loadSkiaImage';

const COMPOSITES_DIR = Paths.cache.uri + 'composites/';

function ensureCompositesDir() {
  const dir = new Directory(COMPOSITES_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

/**
 * Local timestamp formatted for filenames: YYYY-MM-DD-HHmmss. Used as the
 * gallery-visible filename suffix so saved composites read cleanly when
 * sorted alphabetically.
 */
function formatTimestamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

function resolveFontFamilies(family: string | undefined): string[] {
  if (!family || family === 'System') {
    return Platform.OS === 'ios' ? ['Helvetica Neue', 'Helvetica'] : ['sans-serif'];
  }
  if (family === 'serif') return ['serif', 'Times New Roman'];
  if (family === 'monospace') return ['monospace', 'Courier'];
  // Catalog font that wasn't loaded in time falls back to the system
  // typeface — same look the user saw in the live preview.
  if (!isSkiaFontRegistered(family)) {
    return [family, Platform.OS === 'ios' ? 'Helvetica Neue' : 'sans-serif'];
  }
  return [family];
}

function resolveFontWeight(weight: DrawTextOp['weight']): FontWeight {
  if (typeof weight === 'number') return numberToWeight(weight);
  if (weight === 'bold') return FontWeight.Bold;
  if (weight === 'normal' || weight === undefined) return FontWeight.Medium;
  if (typeof weight === 'string' && /^\d+$/.test(weight)) {
    return numberToWeight(parseInt(weight, 10));
  }
  return FontWeight.Medium;
}

function numberToWeight(n: number): FontWeight {
  const rounded = Math.round(n / 100) * 100;
  switch (rounded) {
    case 100: return FontWeight.Thin;
    case 200: return FontWeight.ExtraLight;
    case 300: return FontWeight.Light;
    case 400: return FontWeight.Normal;
    case 500: return FontWeight.Medium;
    case 600: return FontWeight.SemiBold;
    case 700: return FontWeight.Bold;
    case 800: return FontWeight.ExtraBold;
    case 900: return FontWeight.Black;
    default: return FontWeight.Medium;
  }
}

function resolveTextAlign(align: DrawTextOp['align']): TextAlign {
  if (align === 'left') return TextAlign.Left;
  if (align === 'right') return TextAlign.Right;
  return TextAlign.Center;
}

/**
 * Wrap a draw call with a translate+rotate transform centered on the bbox,
 * so the inner draw can use (0,0)-(w,h) local coordinates regardless of
 * rotation.
 */
function withCenteredTransform(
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

function drawDrawImageOp(canvas: SkCanvas, op: DrawImageOp, image: SkImage) {
  const fit: 'cover' | 'fill' = op.kind === 'background' ? 'cover' : 'fill';
  const opacity = op.opacity ?? 1;
  withCenteredTransform(canvas, op.x, op.y, op.width, op.height, op.rotation ?? 0, () => {
    drawImageWithFit(canvas, image, op.width, op.height, fit, opacity);
  });
}

function drawTakeCameraOp(canvas: SkCanvas, op: TakeCameraOp, image: SkImage) {
  withCenteredTransform(canvas, op.x, op.y, op.width, op.height, op.rotation ?? 0, () => {
    drawImageWithFit(canvas, image, op.width, op.height, 'cover', 1);
  });
}

function drawDrawTextOp(canvas: SkCanvas, op: DrawTextOp) {
  const text = op.text ?? '';
  if (!text) return;

  const opacity = op.opacity ?? 1;
  const fontSize = op.fontSize ?? 24;
  const align = resolveTextAlign(op.align);
  const fontFamilies = resolveFontFamilies(op.fontFamily);
  const weight = resolveFontWeight(op.weight);

  const paragraphStyle: SkParagraphStyle = {
    textAlign: align,
    maxLines: 3,
    ellipsis: '…',
  };

  const baseTextStyle: SkTextStyle = {
    fontFamilies,
    fontSize,
    fontStyle: { weight },
  };

  withCenteredTransform(canvas, op.x, op.y, op.width, op.height, op.rotation ?? 0, () => {
    // Stroke pass underneath: render the same glyphs with a stroke paint as
    // foregroundPaint so Skia outlines each character instead of filling.
    const strokeColor = op.strokeColor;
    if (strokeColor) {
      const strokeWidth = op.strokeWidth ?? Math.max(1, Math.round(fontSize * 0.06));
      const strokePaint = Skia.Paint();
      strokePaint.setStyle(PaintStyle.Stroke);
      strokePaint.setStrokeWidth(strokeWidth);
      strokePaint.setColor(Skia.Color(strokeColor));
      strokePaint.setAlphaf(opacity);

      const strokeBuilder = Skia.ParagraphBuilder.Make(paragraphStyle, getSkiaFontProvider());
      strokeBuilder.pushStyle(baseTextStyle, strokePaint);
      strokeBuilder.addText(text);
      strokeBuilder.pop();
      const strokePara = strokeBuilder.build();
      strokePara.layout(op.width);
      const yOffset = Math.max(0, (op.height - strokePara.getHeight()) / 2);
      strokePara.paint(canvas, 0, yOffset);
    }

    // Fill pass on top.
    const fillBuilder = Skia.ParagraphBuilder.Make(paragraphStyle, getSkiaFontProvider());
    const fillPaint = Skia.Paint();
    fillPaint.setColor(Skia.Color(op.color ?? '#000000'));
    fillPaint.setAlphaf(opacity);
    fillBuilder.pushStyle(baseTextStyle, fillPaint);
    fillBuilder.addText(text);
    fillBuilder.pop();
    const fillPara = fillBuilder.build();
    fillPara.layout(op.width);
    const yOffset = Math.max(0, (op.height - fillPara.getHeight()) / 2);
    fillPara.paint(canvas, 0, yOffset);
  });
}

/**
 * Render the preset to a JPEG at canvas-native resolution and write it to
 * cache. Returns the file:// URI of the written image.
 *
 * @param preset Resolved preset (drawImage sources should already be file://
 *               URIs after loadPreset()).
 * @param captured Map of takeCamera op id -> captured photo URI.
 * @param textOverrides Optional per-op text overrides applied at render
 *               time only — never written back to the preset. Lets the
 *               camera session swap a frame's text per-shoot (e.g. caption
 *               of the day) without mutating the source preset file.
 */
export async function composeFrame(
  preset: Preset,
  captured: Record<string, string>,
  textOverrides?: Record<string, string>,
  resolveCtx: ResolveCtx = {},
): Promise<string> {
  const canvasOp = getCanvas(preset);
  if (!canvasOp) throw new Error('composeFrame: preset has no createCanvas op');
  if (!canvasOp.width || !canvasOp.height) {
    throw new Error('composeFrame: invalid canvas dimensions');
  }

  const surface = Skia.Surface.MakeOffscreen(canvasOp.width, canvasOp.height);
  if (!surface) throw new Error('composeFrame: failed to allocate Skia surface');

  const skCanvas = surface.getCanvas();
  skCanvas.drawColor(Skia.Color(canvasOp.background ?? '#ffffff'));

  const ops = getRenderOps(preset);

  // Pre-load every catalog font referenced by drawText ops so the Skia
  // typeface provider has registered glyphs before the Paragraph builder
  // queries it. Falls back gracefully (system font) if a download fails;
  // the resolveFontFamilies helper appends a system fallback in that case.
  const families = new Set<string>();
  for (const op of ops) {
    if (op.op === 'drawText') {
      const fam = (op as DrawTextOp).fontFamily;
      if (fam) families.add(fam);
    }
  }
  if (families.size > 0) {
    await ensureFontsByFamily(families);
  }

  // Render ops sequentially. Image decode is async (file read + native
  // decode); doing it inline keeps z-order trivial and bounds peak memory
  // to one decoded image at a time per loop tick.
  for (const op of ops as Operation[]) {
    try {
      if (op.op === 'drawImage') {
        const draw = op as DrawImageOp;
        if (!draw.source || !isAssetSource(draw.source)) continue;
        const uri = resolveAssetSource(asAssetSource(draw.source), resolveCtx);
        const image = await loadSkiaImage(uri);
        drawDrawImageOp(skCanvas, draw, image);
      } else if (op.op === 'takeCamera') {
        const tk = op as TakeCameraOp;
        // Captured photos are runtime URIs (camera shutter output) and
        // bypass the AssetSource invariant. The fallback static image
        // (rare) must be a canonical AssetSource.
        let uri: string | null = null;
        if (captured[tk.id]) {
          uri = captured[tk.id];
        } else if (tk.source && isAssetSource(tk.source)) {
          uri = resolveAssetSource(asAssetSource(tk.source), resolveCtx);
        }
        if (!uri) continue;
        const image = await loadSkiaImage(uri);
        drawTakeCameraOp(skCanvas, tk, image);
      } else if (op.op === 'drawText') {
        const tx = op as DrawTextOp;
        const override = textOverrides?.[tx.id];
        const effective = override !== undefined ? { ...tx, text: override } : tx;
        drawDrawTextOp(skCanvas, effective);
      }
    } catch (e) {
      // Skip operations that fail to load rather than aborting the whole
      // composite — the user just shot photos and we don't want to discard
      // the session over a missing decoration asset.
      console.warn('composeFrame: skipping op due to error', op.op, op.id, e);
    }
  }

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  // JPEG (q=95) keeps file size in the 2-3MB range and lands the asset in
  // DCIM/ on Android's MediaStore (PNG would route to Pictures/). Source
  // camera photos are already JPEG so there is effectively no quality loss.
  const bytes = snapshot.encodeToBytes(ImageFormat.JPEG, 95);

  ensureCompositesDir();
  const outPath = `${COMPOSITES_DIR}Phosom-${formatTimestamp()}.jpg`;
  const outFile = new File(outPath);
  if (outFile.exists) outFile.delete();
  outFile.create();
  outFile.write(bytes);

  return outPath;
}
