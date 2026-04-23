// MockAPI layer — all UI data flows through this module. It simulates the
// shape of a REST backend (fetch/JSON) with artificial network delay so it
// can be swapped for MockAPI.io or a real server by changing BASE_URL and
// the underlying fetch implementation.

import { Tone } from '@/constants/theme';

export const MOCK_API_BASE_URL = 'https://mockapi.example/api/v1';

function delay<T>(value: T, ms = 220): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export type Tag = string;

/**
 * Thumbnail may be either a bundled `require(...)` module id (number) or a
 * remote/local URI string. Backed by the same source as the RN <Image> prop.
 */
export type ThumbnailSource = number | { uri: string };

export type FrameSummary = {
  id: string;
  /** Bundled preset id (matches CONTENT_SOURCES in bundledPresets.ts). */
  presetId?: string;
  title: string;
  author: string;
  layout: string;
  tone: Tone;
  likes: number;
  saves?: number;
  tags: Tag[];
  tall?: boolean;
  thumbnail?: ThumbnailSource;
};

export type FrameDetail = FrameSummary & {
  description?: string;
  price?: number;
  purchased?: boolean;
};

export type UserProfile = {
  id: string;
  name: string;
  handle: string;
  avatarTone: Tone;
  initial: string;
  memberSince: string;
  counts: {
    frames: number;
    saved: number;
    shots: number;
  };
};

export type CapturedPhoto = {
  id: string;
  frameId: string;
  createdAt: number;
  tone: Tone;
  isNew?: boolean;
};

export type MarketItem = FrameDetail & {
  price: number;
  featured?: boolean;
  badge?: string;
};

// ─────── Seed data ───────
// Content frames backed by real bundled .frame.preset files. Each id matches
// CONTENT_SOURCES in src/lib/bundledPresets.ts so the UI can resolve the
// preset file at runtime through resolveBundledPresetUri().
const CONTENT_FRAMES: FrameSummary[] = [
  {
    id: 'polaroid-portrait',
    presetId: 'polaroid-portrait',
    title: '폴라로이드 세로',
    author: '@phosom',
    layout: '폴라로이드',
    tone: 'peach',
    likes: 2184,
    saves: 612,
    tags: ['폴라로이드', '세로'],
    tall: true,
    thumbnail: require('@/assets/presets/thumbnails/polaroid-portrait.png'),
  },
  {
    id: 'comic-3cut',
    presetId: 'comic-3cut',
    title: '세 컷 만화',
    author: '@phosom',
    layout: '3컷',
    tone: 'cream',
    likes: 1542,
    saves: 388,
    tags: ['만화', '3컷'],
    thumbnail: require('@/assets/presets/thumbnails/comic-3cut.png'),
  },
  {
    id: 'comics-2cut',
    presetId: 'comics-2cut',
    title: '2컷 만화',
    author: '@phosom',
    layout: '2컷',
    tone: 'blush',
    likes: 1189,
    saves: 276,
    tags: ['만화', '2컷'],
    thumbnail: require('@/assets/presets/thumbnails/comics-2cut.png'),
  },
  {
    id: 'pepe-sweat',
    presetId: 'pepe-sweat',
    title: '페페 삐질',
    author: '@phosom',
    layout: '밈',
    tone: 'sage',
    likes: 3021,
    saves: 845,
    tags: ['밈', '페페'],
    thumbnail: require('@/assets/presets/thumbnails/pepe-sweat.png'),
  },
  {
    id: 'jp-driver-licence',
    presetId: 'jp-driver-licence',
    title: '일본 주민등록증',
    author: '@phosom',
    layout: '카드형',
    tone: 'sky',
    likes: 892,
    saves: 201,
    tags: ['증명사진', '일본'],
    thumbnail: require('@/assets/presets/thumbnails/jp-driver-licence.png'),
  },
];

const FEATURED_TODAY: FrameDetail = {
  ...CONTENT_FRAMES[0],
  description: '따뜻한 감성의 세로 폴라로이드 프레임',
};

const TRENDING: FrameSummary[] = [...CONTENT_FRAMES].sort((a, b) => b.likes - a.likes);

const EXPLORE: FrameSummary[] = CONTENT_FRAMES;

const EDITOR_PICKS: FrameSummary[] = CONTENT_FRAMES;

const MARKET: MarketItem[] = [
  { id: 'm1', title: 'Aurora', author: '@velvet', layout: '4컷 세로', tone: 'lilac', likes: 3210, saves: 840, tags: ['아우라', '네온'], price: 1900, featured: true, badge: 'NEW' },
  { id: 'm2', title: 'Morning Dew', author: '@editor', layout: '폴라', tone: 'sage', likes: 2011, saves: 602, tags: ['자연'], price: 1200 },
  { id: 'm3', title: 'Film Noir', author: '@lin', layout: '필름', tone: 'mono', likes: 2812, saves: 910, tags: ['빈티지', '흑백'], price: 2500, badge: 'HOT' },
  { id: 'm4', title: 'Soda Pop', author: '@pop', layout: '2컷', tone: 'peach', likes: 1524, saves: 380, tags: ['레트로'], price: 900 },
  { id: 'm5', title: 'Cloud Nine', author: '@cloud', layout: '4컷', tone: 'sky', likes: 2102, saves: 511, tags: ['하늘'], price: 1500 },
  { id: 'm6', title: 'Berry Kiss', author: '@berry', layout: '폴라', tone: 'rose', likes: 980, saves: 220, tags: ['핑크'], price: 800 },
];

const PROFILE: UserProfile = {
  id: 'user-1',
  name: '소울메이트',
  handle: 'soul_0420',
  avatarTone: 'peach',
  initial: '소',
  memberSince: '2026.04',
  counts: { frames: 24, saved: 186, shots: 52 },
};

const MY_FRAMES: FrameSummary[] = [
  { id: 'my1', title: 'My Polaroid', author: '@me', layout: '폴라', tone: 'peach', likes: 42, saves: 6, tags: [] },
  { id: 'my2', title: 'Four Cuts', author: '@me', layout: '4컷', tone: 'sage', likes: 31, saves: 4, tags: [] },
  { id: 'my3', title: 'Linen Day', author: '@me', layout: '자유', tone: 'blush', likes: 19, saves: 2, tags: [] },
];

const MY_SHOTS: CapturedPhoto[] = [
  'peach', 'sage', 'blush', 'cream', 'lilac', 'sky', 'mono', 'peach', 'sage',
].map((t, i) => ({
  id: `shot-${i}`,
  frameId: 'my1',
  createdAt: Date.now() - i * 86_400_000,
  tone: t as Tone,
  isNew: i < 3,
}));

// ─────── API ───────
export const MockAPI = {
  async getFeatured(): Promise<FrameDetail> {
    return delay(FEATURED_TODAY);
  },
  async getTrending(): Promise<FrameSummary[]> {
    return delay(TRENDING);
  },
  async getExplore(category: string = '전체'): Promise<FrameSummary[]> {
    const all = EXPLORE;
    if (category === '전체') return delay(all);
    if (category === '인기') return delay([...all].sort((a, b) => b.likes - a.likes));
    if (category === '최신') return delay([...all].reverse());
    return delay(all.filter((f) => f.layout.includes(category)));
  },
  async getEditorPicks(): Promise<FrameSummary[]> {
    return delay(EDITOR_PICKS);
  },
  async getCategories(): Promise<string[]> {
    return delay(['전체', '인기', '폴라로이드', '3컷', '2컷', '밈', '카드형']);
  },
  async getProfile(): Promise<UserProfile> {
    return delay(PROFILE);
  },
  async getMyFrames(): Promise<FrameSummary[]> {
    return delay(MY_FRAMES);
  },
  async getMyShots(): Promise<CapturedPhoto[]> {
    return delay(MY_SHOTS);
  },
  async getSaved(): Promise<FrameSummary[]> {
    return delay(EXPLORE.slice(0, 6));
  },
  async getMarket(): Promise<MarketItem[]> {
    return delay(MARKET);
  },
  async getMarketItem(id: string): Promise<MarketItem | undefined> {
    return delay(MARKET.find((m) => m.id === id));
  },
  async purchase(itemId: string): Promise<{ ok: true; itemId: string }> {
    return delay({ ok: true as const, itemId }, 600);
  },
};
