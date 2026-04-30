// Shared constants for editor tool panels. Keeping them out of the screen
// file lets panels be iterated on in isolation.

import type { DrawTextOp } from '@/lib/operations';

export type Tool = 'photo' | 'camera' | 'text' | 'sticker' | 'draw' | 'bg';

export const TEXT_FONTS = [
  { id: 'sans', label: 'Pretendard', family: 'System', weight: '600' as const },
  { id: 'round', label: '고운돋움', family: 'serif', weight: '400' as const },
  { id: 'playful', label: '개구쟁이', family: 'monospace', weight: '700' as const },
  { id: 'serif', label: 'Serif', family: 'serif', weight: '400' as const },
  { id: 'mono', label: 'Mono', family: 'monospace', weight: '500' as const },
];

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
  const targetFam = op.fontFamily ?? undefined;
  const targetWeight = String(op.weight ?? '600');
  const exact = TEXT_FONTS.find((f) => {
    const fam = f.family === 'System' ? undefined : f.family;
    return fam === targetFam && f.weight === targetWeight;
  });
  if (exact) return exact.id;
  const byFamily = TEXT_FONTS.find((f) => {
    const fam = f.family === 'System' ? undefined : f.family;
    return fam === targetFam;
  });
  return (byFamily ?? TEXT_FONTS[0]).id;
}

export const BG_COLORS = ['#ffffff', '#faf3e8', '#f6bfa0', '#c5d3b6', '#d5c7e0', '#edc3c1', '#2b2418'];
export const DRAW_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#d5c7e0'];
export const DRAW_SIZES = [2, 4, 6, 10];
