// DB의 categories 테이블에 등록된 행을 그대로 미러링한 상수.
// 카테고리가 추가/변경되면 이 파일만 수정하면 화면 전반에 반영된다.
// id 값은 실제 DB 행과 일치해야 한다 (PATCH /frames, /assets 의 categoryIds 본문에 그대로 전송된다).

export type CategoryOption = {
  readonly id: number;
  readonly name: string;
};

export const FRAME_CATEGORIES: readonly CategoryOption[] = [
  { id: 4, name: '이벤트' },
  { id: 11, name: '밈/개그' },
  { id: 8, name: '감성' },
  { id: 2, name: '귀여움' },
  { id: 13, name: '일상' },
  { id: 7, name: '기타' },
];

export const ASSET_CATEGORIES: readonly CategoryOption[] = [
  { id: 9, name: '텍스트' },
  { id: 3, name: '말풍선' },
  { id: 1, name: '꾸미기' },
  { id: 11, name: '밈/개그' },
  { id: 6, name: '학교/회사' },
  { id: 14, name: '연예인' },
  { id: 12, name: '스포츠' },
  { id: 5, name: '동물' },
  { id: 10, name: '음식' },
  { id: 7, name: '기타' },
];

// 한 번에 선택 가능한 최대 카테고리 수. 정책 변경 시 여기만 수정한다.
export const MAX_FRAME_CATEGORY_SELECT = 1;
export const MAX_ASSET_CATEGORY_SELECT = 2;

// 일반 사용자가 등록 화면에서 선택할 수 없는 관리자 전용 카테고리 ID
export const ADMIN_ONLY_CATEGORIES = [4]; // 이벤트

export function findFrameCategoryByName(name: string): CategoryOption | undefined {
  return FRAME_CATEGORIES.find((c) => c.name === name);
}

export function findAssetCategoryByName(name: string): CategoryOption | undefined {
  return ASSET_CATEGORIES.find((c) => c.name === name);
}
