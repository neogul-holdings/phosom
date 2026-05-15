/**
 * Explore 화면의 상태(탭, 필터, 검색어, 정렬)를 sessionStorage에서 관리합니다.
 * 프레임/에셋 목록은 저장하지 않아 새로고침·재진입 시 서버에서 다시 받습니다. (스크롤 위치는 SCROLL_KEY)
 */

const STORAGE_KEY = 'phosom_explore_state';
const SCROLL_KEY = 'phosom_explore_scroll';

export type ExploreTab = 'frames' | 'assets';

/** 탐색 목록 정렬: 최신순(기본) | 좋아요 수 인기순 */
export type ExploreSortMode = 'latest' | 'popular';

/** 세션에 저장하는 필드만 (목록 배열은 제외) */
export interface ExploreState {
  tab?: ExploreTab;
  filter?: string;
  query?: string;
  sortMode?: ExploreSortMode;
}

export const exploreStorage = {
  /** 전체 상태 저장 */
  save(state: ExploreState) {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('sessionStorage save failed', e);
    }
  },

  /** 전체 상태 로드 */
  load(): ExploreState | null {
    if (typeof window === 'undefined') return null;
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse explore state', e);
      return null;
    }
  },

  /** 상태 초기화 (홈 이동 시 등) */
  clear() {
    if (typeof window === 'undefined') return;
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SCROLL_KEY);
  },

  /** 스티커 등록 성공 시처럼 특정 탭으로 유도하고 목록만 리셋하고 싶을 때 */
  setTabHint(tab: ExploreTab, filter: string = '전체') {
    if (typeof window === 'undefined') return;
    this.clear();
    this.save({ tab, filter });
  },

  /** 스크롤 위치 저장 */
  saveScroll(scrollTop: number) {
    if (typeof window === 'undefined') return;
    sessionStorage.setItem(SCROLL_KEY, scrollTop.toString());
  },

  /** 스크롤 위치 로드 */
  loadScroll(): number {
    if (typeof window === 'undefined') return 0;
    const saved = sessionStorage.getItem(SCROLL_KEY);
    return saved ? parseInt(saved, 10) : 0;
  },

  /** 필터·탭 변경 등으로 복원을 취소할 때 저장 스크롤 제거 */
  clearScroll() {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.removeItem(SCROLL_KEY);
    } catch (e) {
      console.warn('sessionStorage clearScroll failed', e);
    }
  }
};
