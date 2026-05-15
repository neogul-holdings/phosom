// 탐색 화면 상단의 "이번 주 에디터 픽" 가로 캐러셀 페칭. frames 메인 탭의
// default 모드(검색·태그 없는 상태)에서만 표시되는 작은 부가 콘텐츠라
// useExploreGrid의 무한 그리드와 분리해서 별도 훅으로 둔다.
//
// 호출자가 화면 진입(useFocusEffect)에 맞춰 picks가 갱신되는 것을 의도
// 했기 때문에 본체도 useFocusEffect로 동작 — 탭/온라인 상태가 바뀔 때
// 자동으로 재페치된다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { FrameSummary } from '@/api/mockApi';
import { listFrames, toFrameSummary } from '@/online';

import type { MainTab } from './useExploreFilters';

type Args = {
  mainTab: MainTab;
  online: boolean;
};

export function useExploreEditorPicks({ mainTab, online }: Args): FrameSummary[] {
  const [picks, setPicks] = useState<FrameSummary[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!online || mainTab !== 'frames') {
        setPicks([]);
        return;
      }
      let cancelled = false;
      listFrames({ size: 10, sort: 'popular' })
        .then((p) => {
          if (!cancelled) setPicks(p.items.map(toFrameSummary));
        })
        .catch((err) => console.warn('[phosom:explore] picks failed', err));
      return () => {
        cancelled = true;
      };
    }, [online, mainTab]),
  );

  return picks;
}
