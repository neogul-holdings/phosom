// Shared constants for editor tool panels. Keeping them out of the screen
// file lets panels be iterated on in isolation.

export type Tool = 'photo' | 'text' | 'sticker' | 'draw' | 'bg';

export const TEXT_FONTS = [
  { id: 'sans', label: 'Pretendard', family: 'System', weight: '600' as const },
  { id: 'round', label: '고운돋움', family: 'serif', weight: '400' as const },
  { id: 'playful', label: '개구쟁이', family: 'monospace', weight: '700' as const },
  { id: 'serif', label: 'Serif', family: 'serif', weight: '400' as const },
  { id: 'mono', label: 'Mono', family: 'monospace', weight: '500' as const },
];

export const TEXT_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#e8a07b', '#d5c7e0', '#ffffff'];
export const STICKERS = ['♥', '✿', '☀', '★', '✧', '☘', '✦', '✸', '✶', '♡'];
export const STICKER_COLORS = ['#e06b4b', '#e8a07b', '#d9b34a', '#9fb58a', '#d5c7e0', '#edc3c1'];
export const BG_COLORS = ['#ffffff', '#faf3e8', '#f6bfa0', '#c5d3b6', '#d5c7e0', '#edc3c1', '#2b2418'];
export const DRAW_COLORS = ['#2b2418', '#e06b4b', '#9fb58a', '#d5c7e0'];
export const DRAW_SIZES = [2, 4, 6, 10];
