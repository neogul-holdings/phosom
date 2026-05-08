// Reusable nickname input + availability status. Shared by the
// signup setup screen and the profile edit screen so both surfaces
// render the same affordances and copy.
//
// Status colors:
//   ok          → sage green
//   checking    → muted (neutral)
//   unavailable → danger red
//   error       → danger red
// The status message stays under the field at a fixed line so the
// layout doesn't jump between empty and filled states.

import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

import {
  type NicknameStatus,
  nicknameStatusMessage,
} from './useNicknameAvailability';

type Props = {
  value: string;
  onChangeText: (v: string) => void;
  status: NicknameStatus;
  placeholder?: string;
  maxLength?: number;
  autoFocus?: boolean;
};

export function NicknameField({
  value,
  onChangeText,
  status,
  placeholder = '닉네임',
  maxLength = 12,
  autoFocus = false,
}: Props) {
  const messageColor = colorFor(status);
  const message = nicknameStatusMessage(status);
  return (
    <View>
      <View style={[styles.input, borderFor(status)]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          maxLength={maxLength}
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          autoFocus={autoFocus}
          style={styles.text}
          placeholderTextColor={ThemeA.muted}
        />
      </View>
      <Text style={[styles.message, { color: messageColor }]}>{message ?? ' '}</Text>
    </View>
  );
}

function borderFor(status: NicknameStatus) {
  if (status.kind === 'ok') return { borderColor: ThemeA.sageDeep };
  if (status.kind === 'unavailable' || status.kind === 'error') {
    return { borderColor: ThemeA.danger };
  }
  return { borderColor: ThemeA.line };
}

function colorFor(status: NicknameStatus): string {
  if (status.kind === 'ok') return ThemeA.sageDeep;
  if (status.kind === 'unavailable' || status.kind === 'error') return ThemeA.danger;
  return ThemeA.muted;
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.card,
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
  },
  text: {
    fontSize: 15,
    color: ThemeA.ink,
    paddingVertical: 4,
  },
  message: {
    fontSize: 12,
    marginTop: 6,
    minHeight: 16,
  },
});
