// Kakao sign-in screen.
//
// Uses @react-native-seoul/kakao-login — the native KakaoTalk SDK path.
// On Android the SDK first tries the installed KakaoTalk app and falls
// back to a system browser; on iOS it goes through ASWebAuthenticationSession.
// Either way we get an OAuth access token which we forward to the main
// server (`/api/v1/auth/login`) as `provider=KAKAO, accessToken=<token>`.
//
// Backend currently only supports KAKAO. Google login was the previous
// implementation; it stays in deps for now but is no longer wired up
// from this screen.

import { login as kakaoLogin } from '@react-native-seoul/kakao-login';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDialog } from '@/components/dialog/DialogProvider';
import { RoundIconButton } from '@/components/RoundIconButton';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { alertActionFailed } from '@/lib/dialogs';

import { loginWithProvider } from './session';

const TAG = '[phosom:auth]';

// Kakao 브랜드 가이드 색상
const KAKAO_YELLOW = '#FEE500';
const KAKAO_BROWN = '#191919';

const PRIVACY_URL = 'https://phosom.me/privacy';
// TODO: 이용약관 URL이 게시되면 TERMS_URL을 추가하고 footnote 카피의
// "이용약관" 부분도 동일한 패턴(Linking.openURL)으로 연결한다.

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);

  const handleSignIn = async () => {
    if (busy) return;
    setBusy(true);
    console.log(`${TAG} kakao SDK login start`);
    try {
      const token = await kakaoLogin();
      console.log(`${TAG} kakao SDK login ok, exchanging with server`);
      const { isNewUser } = await loginWithProvider('KAKAO', {
        accessToken: token.accessToken,
      });
      if (isNewUser) {
        console.log(`${TAG} new user → nickname-setup`);
        router.replace('/nickname-setup');
      } else {
        router.replace('/(tabs)');
      }
    } catch (e: any) {
      // 카카오 SDK는 사용자 취소 시 code=ClientErrorCancelled 또는
      // message에 "user cancelled" 류를 반환. 정확한 코드는 플랫폼별로
      // 다르므로 message로 휴리스틱 분기한다.
      const message: string = String(e?.message ?? '').toLowerCase();
      if (
        message.includes('cancel') ||
        e?.code === 'E_CANCELLED_OPERATION' ||
        e?.code === 'ClientErrorCancelled'
      ) {
        console.log(`${TAG} kakao login cancelled by user`);
        return;
      }
      console.warn(`${TAG} kakao login failed`, e);
      // 키 미설정 등 빌드 환경 문제는 alertActionFailed가 message를 노출.
      if (message.includes('kakao_app_key')) {
        void dialog.alert({
          title: '로그인 설정 오류',
          message: '카카오 앱 키가 설정되지 않았어요. 환경설정을 확인해주세요.',
        });
        return;
      }
      alertActionFailed('로그인 실패', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <RoundIconButton
        icon="chevron-left"
        iconSize={20}
        onPress={() => router.back()}
        accessibilityLabel="닫기"
      />

      <View style={styles.hero}>
        <Text style={styles.brand}>
          <Text style={{ color: ThemeA.ink }}>포</Text>
          <Text style={{ color: ThemeA.accent }}>솜</Text>
        </Text>
        <Text style={styles.tag}>프레임을 공유하고 간직하세요.</Text>
      </View>

      <View style={{ gap: Spacing.three }}>
        <Pressable
          style={[styles.kakaoBtn, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={handleSignIn}>
          {busy ? (
            <ActivityIndicator color={KAKAO_BROWN} />
          ) : (
            <>
              <Text style={styles.kakaoMark}>K</Text>
              <Text style={styles.kakaoText}>카카오로 시작하기</Text>
            </>
          )}
        </Pressable>
        <Text style={styles.footnote}>
          로그인하면 Phosom의 이용약관과{' '}
          <Text
            style={styles.footnoteLink}
            onPress={() => {
              void Linking.openURL(PRIVACY_URL);
            }}
            accessibilityRole="link">
            개인정보 처리방침
          </Text>
          에 동의하게 됩니다.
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
  hero: { alignItems: 'center', gap: 8 },
  brand: { fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  tag: { fontSize: 14, color: ThemeA.ink2 },
  kakaoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    backgroundColor: KAKAO_YELLOW,
  },
  kakaoMark: {
    fontSize: 16,
    fontWeight: '900',
    color: KAKAO_BROWN,
    width: 18,
    textAlign: 'center',
  },
  kakaoText: { fontSize: 15, fontWeight: '700', color: KAKAO_BROWN },
  footnote: { fontSize: 11, color: ThemeA.muted, textAlign: 'center', lineHeight: 16 },
  footnoteLink: {
    color: ThemeA.ink2,
    textDecorationLine: 'underline',
  },
});
