// 탐색 화면의 사용자 입력 상태(keyword/tag/sort/mainTab)와 route param
// 하이드레이션, 검색 디바운스를 한 곳에 모은 훅. 페칭/페이지네이션 로직은
// useExploreGrid가 담당하고, 이 훅이 노출한 `mode`/`sortMode`/`mainTab`을
// 그쪽으로 넘기는 구성이다.
//
// route param 하이드레이션
// ------------------------
// asset-detail 같은 다른 화면이 `/(tabs)/explore?tab=assets&filter=동물`로
// 직접 빠진 입력을 push하면 mainTab/tag가 그에 맞춰 갱신되어야 한다.
// useEffect의 deps는 의도적으로 `params.tab` / `params.filter`만 가진다
// — mainTab/tag를 추가하면 사용자가 직접 변경한 값을 param hint가 매번
// 덮어쓰는 버그가 생긴다.

import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { type FrameSort } from '@/online';

const TAG = '[phosom:explore]';

const SEARCH_DEBOUNCE_MS = 350;

export type MainTab = 'frames' | 'assets';

export function isMainTab(value: unknown): value is MainTab {
  return value === 'frames' || value === 'assets';
}

export type ExploreMode =
  | { kind: 'default' }
  | { kind: 'tag'; name: string }
  | { kind: 'search'; keyword: string; tag: string | null };

function deriveMode(keyword: string, tag: string | null): ExploreMode {
  const k = keyword.trim();
  if (k) return { kind: 'search', keyword: k, tag };
  if (tag) return { kind: 'tag', name: tag };
  return { kind: 'default' };
}

export type ExploreFiltersState = {
  mainTab: MainTab;
  handleMainTabChange: (next: MainTab) => void;
  keyword: string;
  setKeyword: (v: string) => void;
  tag: string | null;
  setTag: (v: string | null) => void;
  sortMode: FrameSort;
  handleSortChange: (next: FrameSort) => void;
  mode: ExploreMode;
  isFiltered: boolean;
};

export function useExploreFilters(): ExploreFiltersState {
  const params = useLocalSearchParams<{ tab?: string; filter?: string }>();

  const [mainTab, setMainTab] = useState<MainTab>(
    isMainTab(params.tab) ? params.tab : 'frames',
  );
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [tag, setTag] = useState<string | null>(
    typeof params.filter === 'string' && params.filter.length > 0 ? params.filter : null,
  );
  const [sortMode, setSortMode] = useState<FrameSort>('popular');

  // route param 변동에만 반응. mainTab/tag는 의도적으로 deps에서 제외.
  useEffect(() => {
    if (isMainTab(params.tab) && params.tab !== mainTab) {
      console.log(`${TAG} param hint tab=${params.tab} → switching`);
      setMainTab(params.tab);
    }
    if (typeof params.filter === 'string' && params.filter.length > 0 && params.filter !== tag) {
      console.log(`${TAG} param hint filter="${params.filter}" → applying`);
      setTag(params.filter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.tab, params.filter]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [keyword]);

  const handleSortChange = useCallback((next: FrameSort) => {
    setSortMode((prev) => {
      if (prev === next) return prev;
      console.log(`${TAG} sort change ${prev} → ${next}`);
      return next;
    });
  }, []);

  const handleMainTabChange = useCallback(
    (next: MainTab) => {
      if (next === mainTab) return;
      console.log(`${TAG} main tab ${mainTab} → ${next}`);
      // Tag categories differ between frames(6개) and assets(10개), so
      // reset the active filter to "전체" on tab switch — leaving a
      // stale name would no-op the server filter and confuse the user.
      setTag(null);
      setMainTab(next);
    },
    [mainTab],
  );

  const mode = useMemo(() => deriveMode(debouncedKeyword, tag), [debouncedKeyword, tag]);
  const isFiltered = mode.kind !== 'default';

  return {
    mainTab,
    handleMainTabChange,
    keyword,
    setKeyword,
    tag,
    setTag,
    sortMode,
    handleSortChange,
    mode,
    isFiltered,
  };
}
