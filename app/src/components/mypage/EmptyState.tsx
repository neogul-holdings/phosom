import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Action = {
  label: string;
  onPress: () => void;
};

type Props = {
  icon: IconName;
  label: string;
  /** Optional CTA shown beneath the label so the user has a way out
     of an empty state instead of a dead-end. */
  action?: Action;
};

export function EmptyState({ icon, label, action }: Props) {
  return (
    <View style={styles.root}>
      <Icon name={icon} size={32} color={ThemeA.muted} />
      <Text style={styles.label}>{label}</Text>
      {action && (
        <Pressable onPress={action.onPress} style={styles.cta}>
          <Text style={styles.ctaText}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', paddingVertical: 40, gap: 8 },
  label: { color: ThemeA.muted, fontSize: 13 },
  cta: {
    marginTop: Spacing.three,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  ctaText: { color: ThemeA.ink, fontSize: 13, fontWeight: '700' },
});
