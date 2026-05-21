import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Spacing, ThemeA } from '@/constants/theme';

type Props = {
  categories: readonly string[];
  active: string;
  onChange: (c: string) => void;
};

export function CategoryChips({ categories, active, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ paddingHorizontal: Spacing.five, marginBottom: Spacing.five }}
      contentContainerStyle={{ gap: Spacing.two, paddingRight: Spacing.five }}>
      {categories.map((c) => {
        const isActive = c === active;
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            style={[styles.chip, isActive ? styles.chipActive : styles.chipIdle]}>
            <Text style={[styles.chipText, { color: isActive ? ThemeA.bg : ThemeA.ink }]}>
              {c}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  chipActive: { backgroundColor: ThemeA.ink },
  chipIdle: { backgroundColor: ThemeA.card, borderWidth: 1, borderColor: ThemeA.line },
  chipText: { fontSize: 13, fontWeight: '500' },
});
