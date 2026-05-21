// Cotton palette — externally aligned with the web app at phosom.me.
// Coral primary on warm peach surfaces. Source of truth for colors:
// the web's @theme block in src/app/globals.css. Field names are kept
// (peach/peachDeep/accent/…) so existing call sites don't have to
// change — only the hex values shift.

export const ThemeA = {
  bg: '#FFFFFF',         // bg-main — pure white, mirrors web's bg-bg-main
  bg2: '#FAEAE5',        // surface — warm peach accent surface (hero, halo)
  card: '#FFFFFF',       // card surface — same as bg, hierarchy comes from
                         // line border + shadow rather than tonal contrast
  ink: '#2C2C2A',        // raccoon-dark — primary text
  ink2: '#888780',       // sub-text — secondary text
  muted: '#B8B5AC',      // softer gray for tertiary text
  peach: '#FCD5C8',      // cotton-purple — light peach (chips, tones)
  peachDeep: '#F5A58A',  // cotton-blue — peach
  sage: '#c5d3b6',       // (kept) — secondary tone
  sageDeep: '#9fb58a',   // (kept) — secondary tone
  cream: '#FEF0EC',      // cotton-yellow (kept for tones / preset bg picker)
  rose: '#edc3c1',       // (kept) — secondary tone
  lilac: '#d5c7e0',      // (kept) — secondary tone
  accent: '#E8603C',     // cotton-pink — brand accent (CTA, highlights)
  line: '#F1E6E1',       // soft warm line — visible on white bg without
                         // looking dirty. Slightly lighter than the
                         // previous warmer #EFE0DA so cards on white
                         // breathe more.
  danger: '#d04545',     // (kept)
  shadow: 'rgba(44,44,42,0.12)',  // matches raccoon-dark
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
