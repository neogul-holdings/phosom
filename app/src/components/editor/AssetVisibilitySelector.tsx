// Two-pill visibility picker for the asset (sticker) domain. Mirrors
// frame-detail/VisibilitySelector visually but exposes only PUBLIC /
// PRIVATE — the asset domain has no LINK_ONLY tier on the backend.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AssetVisibility } from '@/online';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const OPTIONS: { value: AssetVisibility; label: string; hint: string }[] = [
  { value: 'PUBLIC', label: '공개', hint: '둘러보기에서 모두에게 보여요' },
  { value: 'PRIVATE', label: '비공개', hint: '나만 사용할 수 있어요' },
];

type Props = {
  value: AssetVisibility;
  onChange: (next: AssetVisibility) => void;
  disabled?: boolean;
};

export function AssetVisibilitySelector({ value, onChange, disabled = false }: Props) {
  const hint = OPTIONS.find((o) => o.value === value)?.hint ?? '';
  return (
    <View>
      <View style={styles.row}>
        {OPTIONS.map((opt) => {
          const active = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => !disabled && onChange(opt.value)}
              disabled={disabled}
              style={[
                styles.segment,
                active ? styles.segmentActive : styles.segmentInactive,
                disabled && { opacity: 0.5 },
              ]}>
              <Text style={[styles.label, active && styles.labelActive]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    alignItems: 'center',
    borderWidth: 1,
  },
  segmentActive: {
    backgroundColor: ThemeA.ink,
    borderColor: ThemeA.ink,
  },
  segmentInactive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.line,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  labelActive: {
    color: '#fff',
  },
  hint: {
    fontSize: 12,
    color: ThemeA.ink2,
    marginTop: 6,
  },
});
