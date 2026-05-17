// 그리드 6곳을 일원화하기 위한 컨테이너 컴포넌트. MediaCard와 짝을
// 이루며, items 매핑·빈 상태·(선택) 로딩 상태를 단일 곳에서 처리한다.
//
// 디자인 결정: Fragment-style (자체 그리드 wrap 없음)
// ──────────────────────────────────────────────────────
// mypage.tsx의 styles.grid는 단일 ScrollView 안에서 4탭이 공유하는
// flexWrap 컨테이너고, explore는 두 컬럼 분배(masonry / round-robin)를
// 부모 hook에서 이미 계산하고 있다. MediaGrid가 자체 컨테이너를
// 강제하면 두 호출 패턴 모두를 깨뜨리거나 prop으로 흡수해야 하므로,
// 일단은 Fragment를 반환해 호출처의 기존 wrap을 보존한다. 컬럼 분배
// 자체의 통일은 후속 PR(PR-7~PR-9 화면 골격 정렬 단계)에서 다룬다.
//
// 책임 범위:
//   - items.length === 0 일 때 empty 노드 자동 렌더 (호출자 빈 상태 분기 제거)
//   - initialLoading=true 시 spinner (페이지 hook의 초기 로드 표시 호환)
//   - loadingMore=true 시 끝에 spinner (무한 스크롤 페이지 hook 호환)
//   - 각 item을 renderItem(item)으로 그리고 keyExtractor로 key 부여
//   - trailing 노드를 items 뒤에 추가 (예: 마이 프레임의 로컬 preset)
//
// 책임이 아닌 범위:
//   - 컨테이너 wrap·border·padding (호출처 결정)
//   - 컬럼 분배 (호출처 또는 후속 PR)
//   - 무한 스크롤 onScroll 트리거 (부모 ScrollView 담당)

import React, { type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { EmptyState } from '@/components/mypage/EmptyState';
import { type IconName } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

export type MediaGridEmpty = {
  icon: IconName;
  label: string;
  /** 선택. 빈 상태에서 사용자가 빠져나갈 수 있는 진입점 (예: 탐색 둘러보기). */
  action?: { label: string; onPress: () => void };
};

export type MediaGridProps<T> = {
  items: T[];
  /**
   * items가 비어 있고 trailing도 없을 때 표시할 빈 상태.
   * 미지정 시 null을 반환해 부모가 자체 처리할 수 있게 한다.
   */
  empty?: MediaGridEmpty;
  /** 페이지 hook이 첫 페이지 페치 중일 때 true. items보다 우선 표시. */
  initialLoading?: boolean;
  /** 추가 페이지 페치 중일 때 true. items 뒤에 spinner 표시. */
  loadingMore?: boolean;
  renderItem: (item: T, index: number) => ReactNode;
  keyExtractor: (item: T, index: number) => string;
  /**
   * items 뒤에 추가로 렌더할 노드들. 마이 프레임 탭의 로컬 preset처럼
   * 서버 리스트와는 별개 소스에서 온 카드들이 동일 그리드에 끼어들 때
   * 사용. trailing이 있으면 items가 비어도 빈 상태로 빠지지 않는다.
   */
  trailing?: ReactNode[];
};

export function MediaGrid<T>({
  items,
  empty,
  initialLoading,
  loadingMore,
  renderItem,
  keyExtractor,
  trailing,
}: MediaGridProps<T>) {
  if (initialLoading) {
    return (
      <View style={initialLoadingStyle}>
        <ActivityIndicator color={ThemeA.muted} />
      </View>
    );
  }

  const hasItems = items.length > 0;
  const hasTrailing = !!trailing && trailing.length > 0;

  if (!hasItems && !hasTrailing) {
    return empty ? <EmptyState icon={empty.icon} label={empty.label} action={empty.action} /> : null;
  }

  return (
    <>
      {items.map((item, index) => (
        <React.Fragment key={keyExtractor(item, index)}>
          {renderItem(item, index)}
        </React.Fragment>
      ))}
      {trailing}
      {loadingMore ? (
        <View style={loadingMoreStyle}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      ) : null}
    </>
  );
}

const initialLoadingStyle = {
  paddingTop: 40,
  alignItems: 'center' as const,
};

const loadingMoreStyle = {
  width: '100%' as const,
  paddingVertical: Spacing.five,
  alignItems: 'center' as const,
};
