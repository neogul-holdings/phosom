// Inline visibility picker — three pill segments for PUBLIC /
// LINK_ONLY / PRIVATE.
//
// Used in two places:
//   - frame-register: pre-publish selection (defaults to PUBLIC).
//   - frame-detail:   owner-only post-publish edit.
// Both share copy + visuals; the only difference is the surrounding
// label and whether `disabled` is set.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FrameVisibility } from '@/online';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const OPTIONS: { value: FrameVisibility; label: string; hint: string }[] = [
  { value: 'PUBLIC', label: '공개', hint: '누구나 탐색에서 볼 수 있어요' },
  { value: 'LINK_ONLY', label: '링크만', hint: '링크 받은 사람만 볼 수 있어요' },
  { value: 'PRIVATE', label: '비공개', hint: '나만 볼 수 있어요' },
];

type Props = {
  value: FrameVisibility;
  onChange: (next: FrameVisibility) => void;
  disabled?: boolean;
};

export function VisibilitySelector({ value, onChange, disabled = false }: Props) {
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
