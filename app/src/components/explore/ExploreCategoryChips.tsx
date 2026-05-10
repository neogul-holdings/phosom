// Horizontal scrollable chip row for category tag filtering. The
// chip data comes from `EXPLORE_CATEGORIES` — a hardcoded curation
// list, see exploreCategories.ts for why.
//
// Selected state rendering: filled when active, outlined otherwise.
// Tapping the active chip clears the filter (returns null), giving
// the user a one-tap escape without needing a separate "전체" chip
// next to the row.

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

import { EXPLORE_CATEGORIES } from './exploreCategories';

type Props = {
  selected: string | null;
  onSelect: (name: string | null) => void;
};

export function ExploreCategoryChips({ selected, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {EXPLORE_CATEGORIES.map((c) => {
        const active = c.name === selected;
        return (
          <Pressable
            key={c.name}
            onPress={() => onSelect(active ? null : c.name)}
            style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
            accessibilityState={{ selected: active }}>
            <Text style={[styles.label, active && styles.labelActive]}># {c.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Spacing.five,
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
  label: { fontSize: 13, fontWeight: '600', color: ThemeA.ink },
  labelActive: { color: '#fff' },
});
