// Catalog of downloadable Korean Google Fonts. URLs target the upstream
// font files via the jsdelivr CDN — these are pulled at runtime and cached
// locally so the APK stays slim. Sizes are listed for visibility; total
// worst-case if a user picks every font is ~19 MB.

export type FontEntry = {
  /** Stable id used by drawText panel state and the URL→file mapping. */
  id: string;
  /** Display label rendered on the font chip. */
  label: string;
  /**
   * Family name registered with expo-font and Skia. drawText ops persist
   * this string in `fontFamily`, so the value must stay stable across
   * versions or older presets will fall back to system fonts.
   */
  family: string;
  /** Numeric weight applied alongside the family. */
  weight: number;
  /** Direct CDN URL of the .ttf or .otf file. */
  url: string;
  /** File extension — kept on the local cache filename. */
  ext: 'ttf' | 'otf';
  /** Approximate file size in bytes (informational). */
  bytes: number;
};

export const FONT_CATALOG: FontEntry[] = [
  {
    id: 'noto-sans-kr',
    label: 'Noto Sans KR',
    family: 'NotoSansKR-Regular',
    weight: 400,
    url: 'https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Sans/SubsetOTF/KR/NotoSansKR-Regular.otf',
    ext: 'otf',
    bytes: 4_644_748,
  },
  {
    id: 'noto-serif-kr',
    label: 'Noto Serif KR',
    family: 'NotoSerifKR-Regular',
    weight: 400,
    url: 'https://cdn.jsdelivr.net/gh/notofonts/noto-cjk@main/Serif/SubsetOTF/KR/NotoSerifKR-Regular.otf',
    ext: 'otf',
    bytes: 7_669_020,
  },
  {
    id: 'black-han-sans',
    label: 'Black Han Sans',
    family: 'BlackHanSans-Regular',
    weight: 900,
    url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/blackhansans/BlackHanSans-Regular.ttf',
    ext: 'ttf',
    bytes: 998_424,
  },
  {
    id: 'dongle',
    label: 'Dongle',
    family: 'Dongle-Regular',
    weight: 400,
    url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/dongle/Dongle-Regular.ttf',
    ext: 'ttf',
    bytes: 4_458_600,
  },
  {
    id: 'jua',
    label: 'Jua',
    family: 'Jua-Regular',
    weight: 400,
    url: 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/jua/Jua-Regular.ttf',
    ext: 'ttf',
    bytes: 2_119_352,
  },
];

export function getFontEntry(id: string): FontEntry | undefined {
  return FONT_CATALOG.find((f) => f.id === id);
}

/**
 * Reverse lookup: given an op's persisted fontFamily/weight, find the
 * catalog entry it came from. Used by the editor panel to highlight the
 * correct chip when a drawText element is selected.
 */
export function matchFontIdByFamily(
  fontFamily: string | undefined,
  weight: number | string | undefined,
): string | undefined {
  if (!fontFamily) return undefined;
  const exact = FONT_CATALOG.find((f) => {
    const w = typeof weight === 'string' ? parseInt(weight, 10) : weight;
    return f.family === fontFamily && f.weight === w;
  });
  if (exact) return exact.id;
  const byFamily = FONT_CATALOG.find((f) => f.family === fontFamily);
  return byFamily?.id;
}
