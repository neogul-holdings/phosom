import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

export function QuickActions() {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.btn, { backgroundColor: ThemeA.cream }]}
        onPress={() => router.push('/market')}>
        <Icon name="store" size={20} color={ThemeA.ink} />
        <Text style={[styles.label, { color: ThemeA.ink }]}>마켓</Text>
      </Pressable>
      <Pressable
        style={[styles.btn, { backgroundColor: ThemeA.ink }]}
        onPress={() => router.push('/(tabs)/create')}>
        <Icon name="plus" size={20} color="#fff" />
        <Text style={[styles.label, { color: '#fff' }]}>새 프레임</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.six,
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: Spacing.four,
    paddingHorizontal: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: { fontSize: 14, fontWeight: '700' },
});
