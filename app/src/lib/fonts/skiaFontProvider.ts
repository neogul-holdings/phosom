// Skia TypefaceFontProvider singleton used by composeFrame. Fonts are
// registered here once a downloaded file lands on disk; the Paragraph
// builder is then constructed against this provider so drawText ops with
// custom families resolve to the correct glyphs at composite time.

import { File } from 'expo-file-system';
import { Skia, type SkTypefaceFontProvider } from '@shopify/react-native-skia';

import type { FontEntry } from './catalog';

let provider: SkTypefaceFontProvider | null = null;
const registered = new Set<string>();

export function getSkiaFontProvider(): SkTypefaceFontProvider {
  if (!provider) provider = Skia.TypefaceFontProvider.Make();
  return provider;
}

export function isSkiaFontRegistered(family: string): boolean {
  return registered.has(family);
}

/**
 * Decode a font file and register it under the entry's family name.
 * Idempotent — repeat calls for the same family are no-ops, which lets
 * the loader call this freely after every successful download.
 */
export async function registerSkiaTypeface(entry: FontEntry, file: File): Promise<void> {
  if (registered.has(entry.family)) return;
  const bytes = await file.bytes();
  const data = Skia.Data.fromBytes(bytes);
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);
  if (!typeface) {
    throw new Error(`Skia: failed to decode typeface for ${entry.family}`);
  }
  getSkiaFontProvider().registerFont(typeface, entry.family);
  registered.add(entry.family);
}
