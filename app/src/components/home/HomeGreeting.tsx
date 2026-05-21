// 홈 상단의 split-color 인사 캡션. \"안녕하세요\"는 accent, 그 뒤
// \", 오늘도 찰칵!\" 부분은 ink로 갈라진다. 시즌 또는 시간대별 카피
// 분기가 추가될 때 이 한 컴포넌트만 손보면 되도록 분리.
//
// BrandMark와 동일하게 inner span에 fontWeight를 명시해 Android의
// nested Text 상속 누락을 방지한다.

import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { ThemeA } from '@/constants/theme';

const GREETING_LEAD = '안녕하세요';
const GREETING_TAIL = ', 오늘도 찰칵!';

export function HomeGreeting() {
  return (
    <Text style={styles.caption}>
      <Text style={[styles.span, styles.lead]}>{GREETING_LEAD}</Text>
      <Text style={[styles.span, styles.tail]}>{GREETING_TAIL}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  caption: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  span: {
    fontWeight: '700',
  },
  lead: { color: ThemeA.accent },
  tail: { color: ThemeA.ink },
});
