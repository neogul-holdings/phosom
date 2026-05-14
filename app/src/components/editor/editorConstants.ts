// Shared constants for editor tool panels. Keeping them out of the screen
// file lets panels be iterated on in isolation.

import type { DrawTextOp } from '@/lib/operations';
import { FONT_CATALOG, matchFontIdByFamily } from '@/lib/fonts/catalog';

export type Tool = 'photo' | 'camera' | 'text' | 'sticker' | 'draw' | 'bg';

// Re-export the runtime-loaded Google Fonts catalog under the legacy
// TEXT_FONTS name so existing UI code keeps compiling. The chip panel
// renders these labels and routes selections through the font loader.
export const TEXT_FONTS = FONT_CATALOG;

export const TEXT_COLORS = ['#2C2C2A', '#E8603C', '#9fb58a', '#F5A58A', '#d5c7e0', '#ffffff'];

// Magnetic snap targets for the rotation handle. 30° grid plus the 45°
// diagonals — the standard set design tools use. Values must stay in
// [0, 360); the snap math compares modulo a full turn so tilted-by-720
// elements still engage at every full revolution.
export const ROTATION_SNAP_ANGLES = [
  0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330,
];
/** Angular tolerance (degrees) within which the rotation locks to a snap target. */
export const ROTATION_SNAP_RADIUS_DEG = 4;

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
  '#2C2C2A',
  '#E8603C',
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

export const BG_COLORS = ['#ffffff', '#FEF0EC', '#FCD5C8', '#c5d3b6', '#d5c7e0', '#edc3c1', '#2C2C2A'];
export const DRAW_COLORS = ['#2C2C2A', '#E8603C', '#9fb58a', '#d5c7e0'];
export const DRAW_SIZES = [2, 4, 6, 10];

// Approximate height of the floating top bar; used to inset the canvas
// area so it does not sit beneath it. The bar itself renders at its
// natural intrinsic size — the canvas just needs enough padding to
// clear it. Bottom-panel reservation is paired with the keyboard-shift
// hook so the canvas slides over the soft keyboard cleanly.
export const TOP_BAR_HEIGHT = 62;
export const BOTTOM_PANEL_RESERVE = 220;
