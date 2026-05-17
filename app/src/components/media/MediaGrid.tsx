// 그리드 6곳을 일원화하기 위한 컨테이너 컴포넌트. MediaCard와 짝을
// 이루며, items 매핑·빈 상태·(선택) 로딩 상태·컬럼 분배를 단일 곳에서
// 처리한다.
//
// 디자인 결정: layout prop으로 분배 방식 흡수
// ──────────────────────────────────────────────────────
// mypage 4탭은 단일 ScrollView 안에서 31% 3열 flex-wrap을 공유하고
// (호출처가 그리드 컨테이너 보유), explore 2 그리드는 마쏘너리/round-robin
// 분배를 자체로 한다. 두 패턴을 layout prop으로 흡수:
//   - 'wrap-3'      (기본): Fragment 반환 — 부모 컨테이너의 flex-wrap을 그대로 활용
//   - 'masonry-2'  : 2 컬럼 View. 호출처가 heightOfMasonryItem으로 카드 높이를 알려주면
//                    두 컬럼의 누적 높이가 균형 잡히도록 분배
//   - 'roundRobin-2': 2 컬럼 View. 인덱스 짝/홀로 단순 분배 (square 카드 등)
//
// 책임 범위:
//   - items.length === 0 일 때 empty 노드 자동 렌더 (호출자 빈 상태 분기 제거)
//   - initialLoading=true 시 spinner
//   - loadingMore=true 시 끝에 spinner
//   - layout에 따라 컬럼 분배 후 renderItem 호출
//   - trailing 노드를 items 뒤에 추가 (wrap-3에서만 의미 있음)
//
// 책임이 아닌 범위:
//   - 부모 ScrollView·padding (호출처 결정)
//   - 무한 스크롤 onScroll 트리거 (부모 ScrollView 담당)

import React, { type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/mypage/EmptyState';
import { type IconName } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

export type MediaGridEmpty = {
  icon: IconName;
  label: string;
  /** 선택. 빈 상태에서 사용자가 빠져나갈 수 있는 진입점 (예: 탐색 둘러보기). */
  action?: { label: string; onPress: () => void };
};

export type MediaGridLayout = 'wrap-3' | 'masonry-2' | 'roundRobin-2';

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
   * 사용. wrap-3에서만 의미 있고, 다른 layout에서는 무시된다.
   */
  trailing?: ReactNode[];
  /**
   * 컬럼 분배 방식. 기본은 wrap-3 (부모 컨테이너가 flex-wrap).
   * masonry-2는 가변 높이 카드의 균형 분배, roundRobin-2는 균일 높이의
   * 단순 분배다.
   */
  layout?: MediaGridLayout;
  /**
   * layout='masonry-2'에서 호출자가 item별 카드 높이를 알려주는 함수.
   * MediaGrid는 도메인을 모르므로 카드 높이를 직접 계산할 수 없다.
   * masonry-2가 아닐 때는 무시된다.
   */
  heightOfMasonryItem?: (item: T, index: number) => number;
};

const DEFAULT_LAYOUT: MediaGridLayout = 'wrap-3';

export function MediaGrid<T>({
  items,
  empty,
  initialLoading,
  loadingMore,
  renderItem,
  keyExtractor,
  trailing,
  layout = DEFAULT_LAYOUT,
  heightOfMasonryItem,
}: MediaGridProps<T>) {
  if (initialLoading) {
    return (
      <View style={styles.initialLoading}>
        <ActivityIndicator color={ThemeA.muted} />
      </View>
    );
  }

  const hasItems = items.length > 0;
  const hasTrailing = !!trailing && trailing.length > 0;

  if (!hasItems && !hasTrailing) {
    return empty ? <EmptyState icon={empty.icon} label={empty.label} action={empty.action} /> : null;
  }

  if (layout === 'masonry-2' || layout === 'roundRobin-2') {
    const columns = splitIntoColumns(items, layout, heightOfMasonryItem);
    return (
      <>
        <View style={styles.row}>
          {columns.map((col, ci) => (
            <View key={ci} style={styles.column}>
              {col.map((entry) => (
                <React.Fragment key={keyExtractor(entry.item, entry.index)}>
                  {renderItem(entry.item, entry.index)}
                </React.Fragment>
              ))}
            </View>
          ))}
        </View>
        {loadingMore ? (
          <View style={styles.loadingMore}>
            <ActivityIndicator color={ThemeA.accent} />
          </View>
        ) : null}
      </>
    );
  }

  // layout === 'wrap-3' (default)
  return (
    <>
      {items.map((item, index) => (
        <React.Fragment key={keyExtractor(item, index)}>
          {renderItem(item, index)}
        </React.Fragment>
      ))}
      {trailing}
      {loadingMore ? (
        <View style={styles.loadingMore}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      ) : null}
    </>
  );
}

type IndexedItem<T> = { item: T; index: number };

function splitIntoColumns<T>(
  items: T[],
  layout: 'masonry-2' | 'roundRobin-2',
  heightOf?: (item: T, index: number) => number,
): IndexedItem<T>[][] {
  const left: IndexedItem<T>[] = [];
  const right: IndexedItem<T>[] = [];

  if (layout === 'masonry-2') {
    let leftHeight = 0;
    let rightHeight = 0;
    items.forEach((item, index) => {
      const h = heightOf ? heightOf(item, index) : 0;
      if (leftHeight <= rightHeight) {
        left.push({ item, index });
        leftHeight += h;
      } else {
        right.push({ item, index });
        rightHeight += h;
      }
    });
  } else {
    // roundRobin-2
    items.forEach((item, index) => {
      (index % 2 === 0 ? left : right).push({ item, index });
    });
  }

  return [left, right];
}

const styles = StyleSheet.create({
  initialLoading: { paddingTop: 40, alignItems: 'center' },
  row: { paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 },
  column: { flex: 1, gap: 10 },
  loadingMore: { width: '100%', paddingVertical: Spacing.five, alignItems: 'center' },
});
