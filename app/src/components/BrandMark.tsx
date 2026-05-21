// 브랜드 \"포솜\" 워드마크. \"포\"는 ink, \"솜\"은 accent로 split-color
// 처리되며 두 글자 모두 명시적으로 동일한 weight·크기를 받는다.
//
// 단일 Text의 부분 색칠 표현을 React Native에서 안정적으로 하려면
// nested Text를 써야 하는데, Android는 inner Text가 부모의
// fontWeight를 일관되게 상속하지 않아 굵기가 빠지는 사례가 있다.
// 그래서 inner span 각각에 weight를 박아둔다.
//
// home·login 양쪽에서 공유되므로 표기/색/굵기 변경은 이 한 파일에서.

import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';

import { ThemeA } from '@/constants/theme';

type Props = {
  /** 브랜드 글자 크기. 기본 28(홈 헤더 사이즈). 로그인 hero는 40 권장. */
  size?: number;
  /** 컨테이너 바깥에서 정렬·여백을 추가로 주고 싶을 때. */
  style?: StyleProp<TextStyle>;
};

export function BrandMark({ size = 28, style }: Props) {
  // letterSpacing은 글자 크기에 비례. 너무 큰 마이너스 트래킹은 작은
  // 사이즈에서 글자가 겹쳐 보이므로 size에 따라 자동 조정.
  const letterSpacing = -size * 0.025;
  return (
    <Text style={[styles.brand, { fontSize: size, letterSpacing }, style]}>
      <Text style={[styles.glyph, styles.glyphInk]}>포</Text>
      <Text style={[styles.glyph, styles.glyphAccent]}>솜</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  brand: {
    // 부모 Text — 자식 색은 inner span에서 책임지고, 여기는 weight·
    // letterSpacing 같은 공통 타이포그래피만 담는다.
    fontWeight: '900',
  },
  glyph: {
    // Android 상속 이슈 회피: 굵기를 inner span에도 명시.
    fontWeight: '900',
  },
  glyphInk: { color: ThemeA.ink },
  glyphAccent: { color: ThemeA.accent },
});
