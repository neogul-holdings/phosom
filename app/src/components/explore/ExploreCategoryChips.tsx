// Horizontal scrollable chip row for category tag filtering. Mirrors
// the chip strip on phosom.me's explore view — leftmost \"전체\" chip
// represents the no-filter state (selected === null), the rest are
// real category names sent to the server as-is.
//
// Selection rules:
//   - tapping \"전체\" clears the filter (onSelect(null))
//   - tapping a real category sets it (onSelect(name))
//   - tapping the currently-active real category also clears it,
//     giving the user a one-tap escape without forcing a trip
//     through \"전체\" specifically.

import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

import { exploreCategoriesFor } from './exploreCategories';

const ALL_LABEL = '전체';

type Props = {
  selected: string | null;
  onSelect: (name: string | null) => void;
  /** Mode-aware vocabulary. 'frames' exposes FRAME_CATEGORIES, 'assets'
     exposes ASSET_CATEGORIES. Defaults to 'frames' so existing
     frame-only callers keep working. */
  mode?: 'frames' | 'assets';
};

type ChipItem = { name: string | null; label: string };

export function ExploreCategoryChips({ selected, onSelect, mode = 'frames' }: Props) {
  const items = useMemo<ChipItem[]>(
    () => [
      { name: null, label: ALL_LABEL },
      ...exploreCategoriesFor(mode).map((c) => ({ name: c.name, label: c.name })),
    ],
    [mode],
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {items.map((item) => {
        const active = item.name === selected;
        const handlePress = () => {
          // Re-tapping an active real category clears it; "전체" is
          // already the cleared state so re-tapping is a no-op.
          if (active && item.name !== null) {
            onSelect(null);
          } else {
            onSelect(item.name);
          }
        };
        return (
          <Pressable
            key={item.label}
            onPress={handlePress}
            style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
            accessibilityState={{ selected: active }}>
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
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
    paddingHorizontal: 16,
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
  label: { fontSize: 13, fontWeight: '700', color: ThemeA.ink },
  labelActive: { color: '#fff' },
});
