// 탐색 화면 상단 메인 탭 (프레임/스티커) 버튼. explore.tsx 인라인에서
// 분리 — 같은 컴포넌트가 두 번 사용되고 자체 스타일을 들고 있어 외부로
// 빼는 게 자연스럽다.

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  label: string;
  icon: 'layers' | 'sticker';
  active: boolean;
  onPress: () => void;
};

export function MainTabButton({ label, icon, active, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.button, active && styles.buttonActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}>
      <Icon name={icon} size={16} color={active ? ThemeA.ink : ThemeA.muted} />
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  buttonActive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.accent,
  },
  label: { fontSize: 13, fontWeight: '700', color: ThemeA.muted },
  labelActive: { color: ThemeA.ink },
});
