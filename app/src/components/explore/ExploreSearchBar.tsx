// Pill-shaped search input + clear button for the explore tab.
// Stateless on its own — the parent owns the keyword state and
// debouncing. Splitting it out keeps explore.tsx focused on the
// query orchestration.

import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, ThemeA } from '@/constants/theme';

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
};

export function ExploreSearchBar({ value, onChange, placeholder = '제목 또는 제작자 검색' }: Props) {
  return (
    <View style={styles.row}>
      <Icon name="search" size={16} color={ThemeA.ink2} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={ThemeA.muted}
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} accessibilityLabel="지우기">
          <Icon name="close" size={14} color={ThemeA.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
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
  input: {
    flex: 1,
    fontSize: 14,
    color: ThemeA.ink,
    padding: 0,
  },
});
