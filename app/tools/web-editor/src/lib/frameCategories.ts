// 백엔드 categories 테이블의 frame 카테고리 미러 (web/lib/constants/categories.ts 와 동일).
// 변경 시 함께 갱신.

export type FrameCategoryOption = { readonly id: number; readonly name: string };

export const FRAME_CATEGORIES: readonly FrameCategoryOption[] = [
  { id: 4, name: '이벤트' },
  { id: 11, name: '밈/개그' },
  { id: 8, name: '감성' },
  { id: 2, name: '귀여움' },
  { id: 13, name: '일상' },
  { id: 7, name: '기타' },
];

/** 관리자 전용 — 일반 사용자 UI 에서는 숨김. */
export const ADMIN_ONLY_FRAME_CATEGORY_IDS: readonly number[] = [4];

/** 한 번에 선택 가능한 최대 카테고리 수. */
export const MAX_FRAME_CATEGORY_SELECT = 1;
