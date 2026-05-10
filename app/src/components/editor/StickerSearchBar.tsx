// Pill-shaped search input used by StickerBrowserSheet. Pure controlled
// input + clear button — debouncing and request issuance happen in the
// parent's catalog hook, not here.

import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
};

export function StickerSearchBar({ value, onChange, placeholder }: Props) {
  return (
    <View style={styles.searchBox}>
      <Icon name="search" size={16} color={ThemeA.ink2} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? '제목 또는 제작자 검색'}
        placeholderTextColor={ThemeA.muted}
        style={styles.searchInput}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChange('')} hitSlop={8}>
          <Icon name="close" size={14} color={ThemeA.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.four,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: ThemeA.ink,
    padding: 0,
  },
});
