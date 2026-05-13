// 홈 화면의 가로 스크롤 큐레이션 섹션 컨테이너.
//
// 웹의 HomeView가 사용하는 패턴(타이틀 + '더보기' + horizontal feed)을
// RN으로 옮긴 것. 카드 자체와 로딩/스켈레톤 placeholders는 호출부가
// children으로 직접 넘겨, 섹션마다 다른 카드 폭/비율을 강제하지 않는다.
//
// gap·first/last margin은 ScrollView contentContainerStyle에서 처리해
// 좌우 여백이 화면 본문 padding과 시각적으로 정렬되도록 한다.

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  title: string;
  onMore?: () => void;
  /** 카드 사이 간격 (px). 기본 12. */
  gap?: number;
  children: React.ReactNode;
};

export function HomeSection({ title, onMore, gap = 12, children }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        {onMore && (
          <Pressable onPress={onMore} hitSlop={8}>
            <Text style={styles.more}>더보기</Text>
          </Pressable>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { gap, paddingHorizontal: Spacing.five },
        ]}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  headerRow: {
    paddingHorizontal: Spacing.five,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: ThemeA.ink,
    letterSpacing: -0.3,
  },
  more: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeA.accent,
  },
  scroll: {
    paddingBottom: 4,
  },
});
