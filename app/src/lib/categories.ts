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

/** 한 번에 선택 가능한 최대 카테고리 수. 정책 변경 시 여기만 수정한다. */
export const MAX_CATEGORY_SELECT = 1;

/**
 * 단일/다중 선택 토글 헬퍼. 웹의 toggleSingleSelect와 동일 동작:
 *   - id가 이미 들어있으면 제거(해제)
 *   - MAX_CATEGORY_SELECT === 1이면 무조건 [id]로 교체
 *   - 한도에 도달했으면 변경 없음
 *   - 그 외에는 append
 */
export function toggleSingleSelect(current: readonly number[], id: number): number[] {
  if (current.includes(id)) return current.filter((x) => x !== id);
  if (MAX_CATEGORY_SELECT === 1) return [id];
  if (current.length >= MAX_CATEGORY_SELECT) return [...current];
  return [...current, id];
}

export function findFrameCategoryByName(name: string): CategoryOption | undefined {
  return FRAME_CATEGORIES.find((c) => c.name === name);
}
