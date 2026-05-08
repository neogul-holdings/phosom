// Home-screen banner curation served by the main server.
//
// Backend: GET /api/v1/banners → BannerResponse[]
//   sorted by `priority` DESC; only "active" banners come back, the
//   admin-side activation flag is never exposed.
//
// The home hero used to be an in-app "featured frame" (top-liked) on
// the test server; that endpoint is gone, so the hero is now a banner
// surface curated by the operations team. The link target can be an
// external URL or an in-app deep link (e.g. phosom://frames/<shareId>) —
// `Linking.openURL` handles both, so this module just hands callers the
// raw string.

import { request } from './http/client';

const TAG = '[phosom:banner]';

export type Banner = {
  id: number;
  imageUrl: string;
  /** External URL or app deep link. May be empty for purely cosmetic
      banners — UI should disable the press in that case. */
  linkUrl: string;
  /** Higher = shown earlier. Server returns the list pre-sorted. */
  priority: number;
};

export async function listBanners(): Promise<Banner[]> {
  console.log(`${TAG} listBanners`);
  const res = await request<Banner[]>('/api/v1/banners');
  console.log(`${TAG} loaded count=${res.length}`);
  return res;
}
