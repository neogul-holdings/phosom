import React from 'react';
import { Text, View } from 'react-native';

import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

export function EmptyState({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 40, gap: 8 }}>
      <Icon name={icon} size={32} color={ThemeA.muted} />
      <Text style={{ color: ThemeA.muted, fontSize: 13 }}>{label}</Text>
    </View>
  );
}
