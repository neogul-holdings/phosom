import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';

export function QuickActions() {
  return (
    <View style={styles.row}>
      {/* 첫 진입자 첫 촬영 경로 명시: 프레임을 골라 → 상세에서
          다운로드/촬영하기로 이어지는 가장 짧은 happy path. */}
      <Pressable
        style={[styles.btn, { backgroundColor: ThemeA.ink }]}
        onPress={() => router.push('/(tabs)/explore')}>
        <Icon name="search" size={20} color="#fff" />
        <Text style={[styles.label, { color: '#fff' }]}>프레임 고르기</Text>
      </Pressable>
      <Pressable
        style={[styles.btn, styles.btnSecondary]}
        onPress={() => router.push('/(tabs)/create')}>
        <Icon name="plus" size={20} color={ThemeA.ink} />
        <Text style={[styles.label, { color: ThemeA.ink }]}>새 프레임 만들기</Text>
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
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  btnSecondary: {
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    elevation: 0,
    shadowOpacity: 0,
  },
  label: { fontSize: 14, fontWeight: '700' },
});
