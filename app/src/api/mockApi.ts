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

export type FrameSummary = {
  id: string;
  title: string;
  author: string;
  layout: string;
  tone: Tone;
  likes: number;
  saves?: number;
  tags: Tag[];
  tall?: boolean;
  thumbnail?: string;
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
const FEATURED_TODAY: FrameDetail = {
  id: 'today-featured',
  title: 'Peach Garden',
  author: '@editor',
  layout: '4컷',
  tone: 'peach',
  likes: 4120,
  saves: 930,
  tags: ['봄', '따뜻한'],
  description: '따뜻한 봄날의 네 컷 프레임',
};

const TRENDING: FrameSummary[] = [
  { id: 't1', title: 'Cafe Noon', author: '@noon', layout: '4컷 세로', tone: 'peach', likes: 1284, saves: 412, tags: ['따뜻한', '카페'] },
  { id: 't2', title: 'Polaroid Spring', author: '@hana', layout: '폴라로이드', tone: 'sage', likes: 982, saves: 311, tags: ['봄', '꽃'] },
  { id: 't3', title: 'Film Memories', author: '@velvet', layout: '필름스트립', tone: 'blush', likes: 2104, saves: 620, tags: ['빈티지', '필름'] },
];

const EXPLORE: FrameSummary[] = [
  { id: 'e1', title: 'Sunny Four', author: '@soul', layout: '4컷', tone: 'peach', likes: 892, tags: [], tall: true },
  { id: 'e2', title: 'Polaroid Mint', author: '@mint', layout: '폴라', tone: 'sage', likes: 621, tags: [] },
  { id: 'e3', title: 'Film Strip 01', author: '@film', layout: '필름', tone: 'blush', likes: 1204, tags: [] },
  { id: 'e4', title: 'Cloud', author: '@sky', layout: '폴라', tone: 'sky', likes: 334, tags: [], tall: true },
  { id: 'e5', title: 'Soft Duo', author: '@duo', layout: '2컷', tone: 'lilac', likes: 456, tags: [] },
  { id: 'e6', title: 'Warm Hour', author: '@warm', layout: '4컷', tone: 'cream', likes: 789, tags: [] },
  { id: 'e7', title: 'Linen', author: '@linen', layout: '자유', tone: 'mono', likes: 210, tags: [] },
  { id: 'e8', title: 'Seoul Sunset', author: '@seoul', layout: '필름', tone: 'peach', likes: 1876, tags: ['도시'] },
  { id: 'e9', title: 'Velvet', author: '@vel', layout: '2컷', tone: 'rose', likes: 502, tags: [] },
];

const EDITOR_PICKS: FrameSummary[] = (
  ['peach', 'sage', 'lilac', 'sky', 'blush'] as Tone[]
).map((t, i) => ({
  id: `pick-${i + 1}`,
  title: `Pick ${i + 1}`,
  author: `@user_${i}`,
  layout: '4컷',
  tone: t,
  likes: 300 + i * 40,
  saves: 80 + i * 12,
  tags: [],
}));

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
    return delay(['전체', '인기', '4컷', '폴라로이드', '필름스트립', '2컷', '자유']);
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
