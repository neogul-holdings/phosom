// Skia paragraph builder for drawText ops.
//
// Two-pass render: when op.strokeColor is set we first draw the same
// glyphs with a stroke paint as foregroundPaint so Skia outlines each
// character, then draw the fill on top. Without the stroke pass the
// fill paint covers the outline and the user sees no border at all.
//
// Font fallbacks:
//   - System / undefined → platform default (Helvetica Neue on iOS,
//     sans-serif on Android)
//   - serif / monospace generic stacks
//   - Catalog font that wasn't loaded in time → keep the requested
//     family but append the platform default so the paragraph builder
//     can fall back gracefully (matches the live preview behaviour).

import {
  FontWeight,
  PaintStyle,
  Skia,
  TextAlign,
  type SkCanvas,
  type SkParagraphStyle,
  type SkTextStyle,
} from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import { getSkiaFontProvider, isSkiaFontRegistered } from '@/lib/fonts/skiaFontProvider';
import { type DrawTextOp } from '@/lib/operations';

import { withCenteredTransform } from './drawImageOp';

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

function resolveFontWeight(weight: DrawTextOp['weight']): FontWeight {
  if (typeof weight === 'number') return numberToWeight(weight);
  if (weight === 'bold') return FontWeight.Bold;
  if (weight === 'normal' || weight === undefined) return FontWeight.Medium;
  if (typeof weight === 'string' && /^\d+$/.test(weight)) {
    return numberToWeight(parseInt(weight, 10));
  }
  return FontWeight.Medium;
}

function resolveTextAlign(align: DrawTextOp['align']): TextAlign {
  if (align === 'left') return TextAlign.Left;
  if (align === 'right') return TextAlign.Right;
  return TextAlign.Center;
}

export function drawDrawTextOp(canvas: SkCanvas, op: DrawTextOp) {
  const text = op.text ?? '';
  if (!text) return;

  const opacity = op.opacity ?? 1;
  const fontSize = op.fontSize ?? 24;
  const align = resolveTextAlign(op.align);
  const fontFamilies = resolveFontFamilies(op.fontFamily);
  const weight = resolveFontWeight(op.weight);

  // No line cap: the element box is grown to fit the text in the editor
  // (S14P31F201-424), so the composite must render every wrapped line to
  // match the on-screen preview rather than truncating at 3 lines.
  const paragraphStyle: SkParagraphStyle = {
    textAlign: align,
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
