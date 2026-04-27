// Google sign-in screen.
//
// Uses @react-native-google-signin/google-signin — the native SDK path.
// The browser-based expo-auth-session flow doesn't work in standalone
// Android builds because Google only accepts https redirect URIs on
// Web OAuth clients, not the custom app scheme. The native SDK uses
// the Android client ID directly (matched on SHA-1 + package) and
// hands us an ID token we forward to the server as-is.

import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loginWithGoogle } from '@/api/session';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

// Configure once at module load. The webClientId is what the server
// verifies tokens against — even on Android/iOS, Google signs the ID
// token with this audience when we pass it here.
GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  offlineAccess: false,
});

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Warn early if a device is missing Google Play Services — the
    // SDK throws a confusing error mid-sign-in otherwise.
    GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true }).catch(() => {});
  }, []);

  const handleSignIn = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await GoogleSignin.signIn();
      // v13+ returns { type, data }; older returns the userInfo directly.
      const idToken =
        (res as any)?.data?.idToken ?? (res as any)?.idToken ?? null;
      if (!idToken) {
        Alert.alert('로그인 실패', 'Google에서 ID 토큰을 받지 못했어요.');
        return;
      }
      await loginWithGoogle(idToken);
      router.replace('/(tabs)');
    } catch (e: any) {
      if (e?.code === statusCodes.SIGN_IN_CANCELLED) return;
      if (e?.code === statusCodes.IN_PROGRESS) return;
      if (e?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Google Play 서비스 필요', '이 기기에서는 Google 로그인을 사용할 수 없어요.');
        return;
      }
      Alert.alert('로그인 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Pressable style={styles.closeBtn} onPress={() => router.back()} accessibilityLabel="닫기">
        <Icon name="chevron-left" size={20} color={ThemeA.ink} />
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.brand}>Phosom</Text>
        <Text style={styles.tag}>프레임을 공유하고 간직하세요.</Text>
      </View>

      <View style={{ gap: Spacing.three }}>
        <Pressable
          style={[styles.googleBtn, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={handleSignIn}>
          {busy ? (
            <ActivityIndicator color={ThemeA.ink} />
          ) : (
            <>
              <Icon name="user" size={16} color={ThemeA.ink} />
              <Text style={styles.googleText}>Google 계정으로 계속하기</Text>
            </>
          )}
        </Pressable>
        <Text style={styles.footnote}>
          로그인하면 Phosom의 이용약관과 개인정보 처리방침에 동의하게 됩니다.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ThemeA.bg,
    paddingHorizontal: Spacing.five,
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { alignItems: 'center', gap: 8 },
  brand: { fontSize: 40, color: ThemeA.ink, fontWeight: '500', letterSpacing: -1 },
  tag: { fontSize: 14, color: ThemeA.ink2 },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  googleText: { fontSize: 15, fontWeight: '700', color: ThemeA.ink },
  footnote: { fontSize: 11, color: ThemeA.muted, textAlign: 'center', lineHeight: 16 },
});
