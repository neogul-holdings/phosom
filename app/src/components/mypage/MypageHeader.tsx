// Top bar of the mypage route — title + the two round-button actions
// (preset import / login·logout). Owns the auth-related branching so
// the route component doesn't have to know about login modals,
// offline-mode messaging, or sign-out confirmation flow.

import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Spacing, ThemeA } from '@/constants/theme';
import { signOut, type SessionUser } from '@/online';

type Props = {
  user: SessionUser | null;
  /** Online status from `useOnlineStatus()` — disables login when false. */
  online: boolean;
  /** True while a preset import is in flight; disables the import button
      and dims its color so rapid taps don't double-fire the picker. */
  importing: boolean;
  onImport: () => void;
};

export function MypageHeader({ user, online, importing, onImport }: Props) {
  const dialog = useDialog();
  const toast = useToast();

  const handleAuthAction = () => {
    if (!user) {
      if (!online) {
        toast.show({
          kind: 'info',
          message: '오프라인이라 로그인은 잠시 쉬어가요.',
        });
        return;
      }
      router.push('/login');
      return;
    }
    void dialog
      .confirm({
        title: '로그아웃',
        message: '정말 로그아웃할까요?',
        confirmText: '로그아웃',
        destructive: true,
      })
      .then((ok) => {
        if (ok) void signOut();
      });
  };

  return (
    <View style={styles.topBar}>
      <Text style={styles.title}>마이페이지</Text>
      <View style={{ flexDirection: 'row', gap: Spacing.two }}>
        <RoundIconButton
          icon="download"
          onPress={onImport}
          disabled={importing}
          accessibilityLabel="프레임 가져오기"
          color={importing ? ThemeA.muted : ThemeA.ink}
          iconSize={18}
        />
        <RoundIconButton
          icon={user ? 'settings' : 'user'}
          accessibilityLabel={user ? '로그아웃' : '로그인'}
          iconSize={18}
          disabled={!user && !online}
          color={!user && !online ? ThemeA.muted : ThemeA.ink}
          onPress={handleAuthAction}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 22, fontWeight: '700', color: ThemeA.ink, letterSpacing: -0.5 },
});
