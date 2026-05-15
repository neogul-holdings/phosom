// Explore 탭의 카테고리 chip strip 어휘. id+name SoT인
// `lib/categories.ts`의 FRAME_CATEGORIES / ASSET_CATEGORIES에서 name만
// derive해 탐색·등록 화면이 동일한 카테고리 집합을 보여주도록 한다.
//
// 탐색 쿼리는 GET /api/v1/frames/tags?name=... / /api/v1/assets/tags?
// name=... 형태로 name을 그대로 사용하므로 id가 필요 없고, name만
// 노출하는 가벼운 형태로 둔다. 등록 쪽은 lib/categories.ts의
// FRAME_CATEGORIES / ASSET_CATEGORIES(id 포함)를 직접 임포트해
// categoryIds 본문에 id를 보낸다.

import { ASSET_CATEGORIES, FRAME_CATEGORIES } from '@/lib/categories';

export type ExploreCategory = {
  /** Backend category name. Sent as-is to /frames/tags?name= or
     /assets/tags?name=. */
  name: string;
};

export const FRAME_EXPLORE_CATEGORIES: readonly ExploreCategory[] =
  FRAME_CATEGORIES.map((c) => ({ name: c.name }));

export const ASSET_EXPLORE_CATEGORIES: readonly ExploreCategory[] =
  ASSET_CATEGORIES.map((c) => ({ name: c.name }));

/** Backwards-compat alias — frames만 노출하던 시절의 호출처들이
   파일 import만 갈아끼우면 되도록 유지. 새 호출처는 mode에 따라
   FRAME_/ASSET_EXPLORE_CATEGORIES를 직접 선택한다. */
export const EXPLORE_CATEGORIES = FRAME_EXPLORE_CATEGORIES;

/** Mode에 따라 노출할 카테고리 목록을 돌려준다. 'frames' 모드는 프레임
   카테고리(6개), 'assets' 모드는 스티커 카테고리(10개). */
export function exploreCategoriesFor(mode: 'frames' | 'assets'): readonly ExploreCategory[] {
  return mode === 'assets' ? ASSET_EXPLORE_CATEGORIES : FRAME_EXPLORE_CATEGORIES;
}
