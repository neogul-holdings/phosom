// Nickname setup screen for new social-signup users.
//
// Reached by `/nickname-setup` after the kakao login response carries
// `isNewUser: true`. The server already assigns a temporary nickname
// at signup, but this screen lets the user pick a personal one before
// they hit the home feed. We `router.replace` here from LoginScreen
// so the back gesture from this screen doesn't pop into the login
// modal — the only forward path is "확인".

import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchCurrentUser, updateProfile } from '@/online';
import {
  NicknameField,
  useNicknameAvailability,
} from '@/components/profile';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { alertActionFailed } from '@/lib/dialogs';

const TAG = '[phosom:user]';

export default function NicknameSetupScreen() {
  const insets = useSafeAreaInsets();
  const [nickname, setNickname] = useState('');
  const status = useNicknameAvailability(nickname);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = status.kind === 'ok' && !submitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    console.log(`${TAG} signup nickname submit "${nickname}"`);
    try {
      await updateProfile({ nickname });
      // Re-fetch /me so the SessionUser broadcast gets the updated
      // nickname (PATCH returns the same shape but session.ts owns
      // the cached state, so we route through fetchCurrentUser).
      await fetchCurrentUser();
      console.log(`${TAG} signup nickname ok → home`);
      router.replace('/(tabs)');
    } catch (e) {
      console.warn(`${TAG} signup nickname failed`, e);
      alertActionFailed('닉네임 설정 실패', e);
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, nickname]);

  return (
    <KeyboardAvoidingView
      // The input + submit live at the bottom (justifyContent: space-between)
      // and there's no scroll view, so on Android the keyboard covered them
      // when behavior was undefined (edge-to-edge means the window doesn't
      // resize on its own). 'height' shrinks the container above the
      // keyboard. See S14P31F201-421.
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.root, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.hero}>
        <Text style={styles.title}>닉네임을 정해주세요</Text>
        <Text style={styles.sub}>
          다른 사람에게 보여줄 이름이에요. 나중에 마이페이지에서 바꿀 수 있어요.
        </Text>
      </View>

      <View style={{ gap: Spacing.three }}>
        <NicknameField
          value={nickname}
          onChangeText={setNickname}
          status={status}
          autoFocus
        />
        <Pressable
          style={[styles.submit, !canSubmit && { opacity: 0.5 }]}
          disabled={!canSubmit}
          onPress={handleSubmit}>
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitText}>확인</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ThemeA.bg,
    paddingHorizontal: Spacing.five,
    justifyContent: 'space-between',
  },
  hero: {
    gap: Spacing.three,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeA.ink,
    letterSpacing: -0.5,
  },
  sub: {
    fontSize: 14,
    color: ThemeA.ink2,
    lineHeight: 20,
  },
  submit: {
    paddingVertical: 14,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.ink,
    alignItems: 'center',
    marginTop: Spacing.three,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});
