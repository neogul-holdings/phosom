// 탐색 탭의 정렬 모드 토글 (최신순 / 인기순).
//
// 디자인은 ExploreCategoryChips와 동일한 pill chip 패턴을 따른다 —
// 활성: accent fill + 흰 텍스트, 비활성: card 배경 + line border.
// 두 옵션만 있어 dropdown 대신 가로로 펼쳐 한 번에 노출하는 게 모바일
// 인터랙션상 더 빠르다.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

export type ExploreSortMode = 'popular' | 'latest';

const OPTIONS: { id: ExploreSortMode; label: string }[] = [
  { id: 'popular', label: '인기순' },
  { id: 'latest', label: '최신순' },
];

type Props = {
  value: ExploreSortMode;
  onChange: (next: ExploreSortMode) => void;
};

export function ExploreSortChips({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {OPTIONS.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            accessibilityState={{ selected: active }}
            style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}>
            <Text style={[styles.label, active && styles.labelActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Spacing.five,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipActive: {
    backgroundColor: ThemeA.accent,
    borderColor: ThemeA.accent,
  },
  chipInactive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.line,
  },
  label: { fontSize: 12, fontWeight: '700', color: ThemeA.ink2 },
  labelActive: { color: '#fff' },
});
