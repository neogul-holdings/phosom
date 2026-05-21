// 백엔드 categories 테이블의 id+name 매핑을 그대로 미러링한 상수.
// 웹의 src/lib/constants/categories.ts와 동치 — 같은 백엔드를 두
// 플랫폼이 공유하므로 같은 vocabulary를 노출한다.
//
// id는 실제 DB 행과 일치해야 한다 (POST /frames의 categoryIds 본문에
// 그대로 전송된다). 카테고리가 추가/변경되면 이 파일과 웹 쪽 동명
// 파일을 함께 손봐야 한다.
//
// 참고: 백엔드는 카테고리 list 엔드포인트를 노출하지 않으므로 이
// 클라이언트 상수가 사실상 source of truth. 추후 BE가 list API를
// 추가하면 이 상수를 fetch 결과로 대체할 수 있도록 export 단위는
// 유지한다.

export type CategoryOption = {
  readonly id: number;
  readonly name: string;
};

export const FRAME_CATEGORIES: readonly CategoryOption[] = [
  { id: 4, name: '이벤트' },
  { id: 11, name: '밈' },
  { id: 8, name: '감성' },
  { id: 2, name: '귀여움' },
  { id: 13, name: '개그' },
  { id: 7, name: '기타' },
];

/**
 * Sticker(asset) 카테고리 — 웹의 ASSET_CATEGORIES와 동치. id는 백엔드
 * categories 테이블 행과 일치해야 한다(/api/v1/assets의 categoryIds
 * 본문에 그대로 전송). frame 쪽과 일부 id 중복(11 '밈', 7 '기타')은
 * 공유 카테고리 — 한 행을 두 도메인에서 모두 노출.
 */
export const ASSET_CATEGORIES: readonly CategoryOption[] = [
  { id: 9, name: '텍스트' },
  { id: 3, name: '말풍선' },
  { id: 1, name: '꾸미기' },
  { id: 11, name: '밈' },
  { id: 6, name: '학교/회사' },
  { id: 14, name: '연예인' },
  { id: 12, name: '스포츠' },
  { id: 5, name: '동물' },
  { id: 10, name: '음식' },
  { id: 7, name: '기타' },
];

/** 한 번에 선택 가능한 최대 frame 카테고리 수. */
export const MAX_FRAME_CATEGORY_SELECT = 1;

/** 한 번에 선택 가능한 최대 asset 카테고리 수. 웹과 동일(2개). */
export const MAX_ASSET_CATEGORY_SELECT = 2;

/** Backwards-compat alias for callers that still reference MAX_CATEGORY_SELECT
   (frame 등록 화면 등 — frame 카테고리는 단일 선택이라 기존 의미 그대로). */
export const MAX_CATEGORY_SELECT = MAX_FRAME_CATEGORY_SELECT;

/** '기타' 카테고리는 다른 카테고리와 공존 불가 — 선택하면 단독으로 둔다.
   웹의 AssetCreationModal에서 ID=7을 특수 처리하는 것과 같은 정책. */
const OTHER_CATEGORY_ID = 7;

/**
 * 단일 선택 토글 — frame 카테고리 chip 등에서 사용.
 *   - id가 이미 들어있으면 제거
 *   - 그렇지 않으면 무조건 [id]로 교체
 */
export function toggleSingleSelect(current: readonly number[], id: number): number[] {
  if (current.includes(id)) return current.filter((x) => x !== id);
  return [id];
}

/**
 * 다중 선택 토글 — sticker 카테고리 chip에서 사용. 웹 AssetCreationModal의
 * onClick 로직과 동치 동작:
 *   - 이미 선택돼 있으면 해제
 *   - '기타'(id=7)를 새로 선택하면 기존 모두 해제하고 [기타] 단독
 *   - 일반 카테고리를 새로 선택할 때 '기타'가 들어있으면 함께 해제
 *   - max를 넘어서면 가장 오래된 항목을 밀어내지 않고 'limit' 결과 반환
 *
 * 반환값:
 *   - `next`: 다음 선택 상태(불변 새 배열).
 *   - `result`: 'changed' | 'limit' — 'limit'면 호출자가 토스트 등으로
 *      "최대 N개" 안내를 띄울 수 있음.
 */
export type ToggleMultiResult = {
  next: number[];
  result: 'changed' | 'limit';
};

export function toggleMultiSelect(
  current: readonly number[],
  id: number,
  max: number,
): ToggleMultiResult {
  if (current.includes(id)) {
    return { next: current.filter((x) => x !== id), result: 'changed' };
  }
  if (id === OTHER_CATEGORY_ID) {
    return { next: [OTHER_CATEGORY_ID], result: 'changed' };
  }
  const withoutOther = current.filter((x) => x !== OTHER_CATEGORY_ID);
  if (withoutOther.length >= max) {
    return { next: [...current], result: 'limit' };
  }
  return { next: [...withoutOther, id], result: 'changed' };
}

export function findFrameCategoryByName(name: string): CategoryOption | undefined {
  return FRAME_CATEGORIES.find((c) => c.name === name);
}

export function findAssetCategoryByName(name: string): CategoryOption | undefined {
  return ASSET_CATEGORIES.find((c) => c.name === name);
}
