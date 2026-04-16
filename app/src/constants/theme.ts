// Cream Pastel theme (CONCEPT A). Warm cream, peach, sage, rounded.

export const ThemeA = {
  bg: '#faf3e8',
  bg2: '#f2e9d8',
  card: '#ffffff',
  ink: '#2b2418',
  ink2: '#6b5f4c',
  muted: '#a89a82',
  peach: '#f6bfa0',
  peachDeep: '#e8a07b',
  sage: '#c5d3b6',
  sageDeep: '#9fb58a',
  cream: '#f4e5c8',
  rose: '#edc3c1',
  lilac: '#d5c7e0',
  accent: '#e06b4b',
  line: '#eadfc9',
  danger: '#d04545',
  shadow: 'rgba(43,36,24,0.12)',
} as const;

export type Tone = 'peach' | 'sage' | 'blush' | 'cream' | 'lilac' | 'sky' | 'mono' | 'rose';

export const TonePairs: Record<Tone, [string, string]> = {
  peach: ['#fad7c0', '#f5c2a3'],
  sage: ['#d4e0cf', '#bfd2b8'],
  blush: ['#f0d2d8', '#e3bcc5'],
  cream: ['#f5ebd2', '#eadcb7'],
  lilac: ['#dbd0e8', '#c9bbd9'],
  sky: ['#cce0ed', '#b3cfe2'],
  mono: ['#ddd9d0', '#c9c4b8'],
  rose: ['#f5d2d0', '#ebb8b5'],
};

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  seven: 32,
  eight: 40,
} as const;

export const Radii = {
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const Fonts = {
  sans: 'System',
  rounded: 'System',
  mono: 'monospace',
} as const;
