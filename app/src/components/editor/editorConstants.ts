// Shared constants for editor tool panels. Keeping them out of the screen
// file lets panels be iterated on in isolation.

import type { DrawTextOp } from '@/lib/operations';
import { FONT_CATALOG, matchFontIdByFamily } from '@/lib/fonts/catalog';

export type Tool = 'photo' | 'camera' | 'text' | 'sticker' | 'draw' | 'bg';

// Re-export the runtime-loaded Google Fonts catalog under the legacy
// TEXT_FONTS name so existing UI code keeps compiling. The chip panel
// renders these labels and routes selections through the font loader.
export const TEXT_FONTS = FONT_CATALOG;

export const TEXT_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#e8a07b', '#d5c7e0', '#ffffff'];

// Text size is stored as a fraction of canvas width so it scales with the
// document. Keep a concrete default that matches the old 'md' preset.
export const TEXT_SIZE_MIN_MULTIPLIER = 0.025;
export const TEXT_SIZE_MAX_MULTIPLIER = 0.18;
export const TEXT_SIZE_DEFAULT_MULTIPLIER = 0.07;

// `null` represents "no stroke". Ordered with "no stroke" first so the
// default option is immediately visible.
export const TEXT_STROKE_COLORS: (string | null)[] = [
  null,
  '#ffffff',
  '#2b2418',
  '#e06b4b',
  '#9fb58a',
];

/**
 * Resolve a TEXT_FONTS entry from a drawText op's fontFamily + weight.
 * Falls back to a family-only match, then to the first font, so the
 * panel always has a concrete selection to highlight.
 */
export function matchTextFontId(op: Pick<DrawTextOp, 'fontFamily' | 'weight'>): string {
  const matched = matchFontIdByFamily(op.fontFamily ?? undefined, op.weight as number | string | undefined);
  return matched ?? TEXT_FONTS[0].id;
}

export const BG_COLORS = ['#ffffff', '#faf3e8', '#f6bfa0', '#c5d3b6', '#d5c7e0', '#edc3c1', '#2b2418'];
export const DRAW_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#d5c7e0'];
export const DRAW_SIZES = [2, 4, 6, 10];
