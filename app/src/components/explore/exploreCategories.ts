// Explore 탭의 카테고리 chip strip 어휘. id+name SoT인
// `lib/categories.ts`의 FRAME_CATEGORIES에서 name만 derive해
// 탐색·등록 두 화면이 동일한 카테고리 집합을 보여주도록 한다.
//
// 탐색 쿼리는 GET /api/v1/frames/tags?name=... 형태로 name을 그대로
// 사용하므로 id가 필요 없고, name만 노출하는 가벼운 형태로 둔다.
// 등록 쪽은 lib/categories.ts의 FRAME_CATEGORIES (id 포함)를 직접
// 임포트해 categoryIds 본문에 id를 보낸다.

import { FRAME_CATEGORIES } from '@/lib/categories';

export type ExploreCategory = {
  /** Backend category name. Sent as-is to /frames/tags?name=. */
  name: string;
};

export const EXPLORE_CATEGORIES: readonly ExploreCategory[] = FRAME_CATEGORIES.map(
  (c) => ({ name: c.name }),
);
