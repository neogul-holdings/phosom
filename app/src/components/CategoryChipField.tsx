// id 기반 카테고리 chip 피커. 웹 ManageFramesView의 동명
// 컴포넌트와 같은 동작 — 활성 시 accent fill + 흰 텍스트, 비활성은
// 흰 배경 + 연한 테두리.
//
// MAX_CATEGORY_SELECT가 1이라 toggle 결과는 사실상 "현재 선택을
// 다른 항목으로 교체"가 되고, 같은 항목을 다시 누르면 해제된다.
// 호출부는 lib/categories의 toggleSingleSelect를 그대로 활용해
// 단일/다중 모드 변경에 대응한다.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { type CategoryOption, MAX_CATEGORY_SELECT } from '@/lib/categories';

type Props = {
  categories: readonly CategoryOption[];
  selectedIds: readonly number[];
  onToggle: (id: number) => void;
};

export function CategoryChipField({ categories, selectedIds, onToggle }: Props) {
  return (
    <View style={styles.wrap}>
      {categories.map((c) => {
        const selected = selectedIds.includes(c.id);
        return (
          <Pressable
            key={c.id}
            onPress={() => onToggle(c.id)}
            style={[styles.chip, selected ? styles.chipActive : styles.chipInactive]}
            accessibilityState={{ selected }}>
            <Text style={[styles.label, selected && styles.labelActive]}>{c.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 선택 한도가 1이 아니라 다중일 때 \"최대 N개\" 안내를 자동 노출하는
 * 헬퍼. 호출부에서 라벨 줄에 인라인으로 끼워 쓴다. */
export function CategoryHint() {
  if (MAX_CATEGORY_SELECT <= 1) return null;
  return <Text style={styles.hint}>최대 {MAX_CATEGORY_SELECT}개</Text>;
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  label: { fontSize: 13, fontWeight: '700', color: ThemeA.ink2 },
  labelActive: { color: '#fff' },
  hint: {
    fontSize: 11,
    color: ThemeA.muted,
    marginLeft: 8,
  },
});
