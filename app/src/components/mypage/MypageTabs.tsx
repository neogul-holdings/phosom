import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, ThemeA } from '@/constants/theme';

export type MypageTabId = 'frames' | 'stickers' | 'photos' | 'likes';

const TABS: { id: MypageTabId; label: string }[] = [
  { id: 'frames', label: '내 프레임' },
  { id: 'stickers', label: '내 스티커' },
  { id: 'photos', label: '촬영한 사진' },
  { id: 'likes', label: '좋아요' },
];

type Props = {
  active: MypageTabId;
  onChange: (id: MypageTabId) => void;
};

export function MypageTabs({ active, onChange }: Props) {
  return (
    <View style={styles.tabs}>
      {TABS.map((t) => {
        const isActive = active === t.id;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 2,
              borderBottomWidth: 2,
              borderBottomColor: isActive ? ThemeA.accent : 'transparent',
              marginBottom: -1,
            }}>
            <Text
              style={{
                fontSize: 13,
                fontWeight: isActive ? '700' : '500',
                color: isActive ? ThemeA.ink : ThemeA.ink2,
              }}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function isMypageTabId(v: unknown): v is MypageTabId {
  return v === 'frames' || v === 'stickers' || v === 'photos' || v === 'likes';
}

const styles = StyleSheet.create({
  tabs: {
    paddingHorizontal: Spacing.five,
    flexDirection: 'row',
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: ThemeA.line,
  },
});
