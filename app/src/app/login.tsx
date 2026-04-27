// Google sign-in screen.
//
// Uses expo-auth-session's Google helper in ID-token mode — the server
// verifies the token itself, so we never hold a Google access token or
// hit Google APIs beyond auth. On success we route back to wherever
// the user came from (or tabs root).

import * as Google from 'expo-auth-session/providers/google';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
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

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [exchanging, setExchanging] = useState(false);

  const [, response, promptAsync] = Google.useIdTokenAuthRequest({
    // Client IDs come from EAS/app config; left as env for now so the
    // same bundle works across dev/prod without a rebuild.
    clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type !== 'success') return;
    const idToken = response.params.id_token;
    if (!idToken) {
      Alert.alert('로그인 실패', 'Google에서 ID 토큰을 받지 못했어요.');
      return;
    }
    setExchanging(true);
    loginWithGoogle(idToken)
      .then(() => {
        if (redirect) router.replace(redirect as any);
        else router.replace('/(tabs)');
      })
      .catch((e: any) => {
        Alert.alert('로그인 실패', e?.message ?? '잠시 후 다시 시도해 주세요.');
      })
      .finally(() => setExchanging(false));
  }, [response, redirect]);

  const busy = exchanging || response?.type === 'success';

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
          onPress={() => promptAsync()}>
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
