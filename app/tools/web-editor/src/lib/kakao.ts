// Kakao JS SDK 얇은 래퍼. accessToken 만 받아오면 그 다음은 백엔드 /auth/login 이 처리.
//
// 코드 플로우(redirect_uri)를 쓰지 않는 이유:
// - 백엔드 oauth.kakao.redirectUri 는 phosom.me 용 한 개로 고정.
// - 웹 에디터는 별도 도메인(phosom-editor.ouor.workers.dev)이라 redirect_uri 충돌.
// - JS SDK 의 popup 플로우는 redirect_uri 가 Kakao 콘솔의 "사이트 도메인" 으로만
//   제한되므로 동일 키로 여러 도메인 운용이 쉽다.

import { env } from '../env';

type KakaoAuth = {
  login(options: {
    scope?: string;
    throughTalk?: boolean;
    success: (authObj: { access_token: string }) => void;
    fail: (err: unknown) => void;
  }): void;
  logout(callback?: () => void): void;
};

type KakaoSdk = {
  init(jsKey: string): void;
  isInitialized(): boolean;
  Auth: KakaoAuth;
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

function getSdk(): KakaoSdk {
  const sdk = window.Kakao;
  if (!sdk) {
    throw new Error(
      'Kakao SDK 가 로드되지 않았어요. 잠시 후 다시 시도해 주세요.',
    );
  }
  if (!sdk.isInitialized()) sdk.init(env.kakaoJsKey);
  return sdk;
}

/** 카카오 로그인 팝업을 띄우고 accessToken 을 받아온다. */
export function loginWithKakao(): Promise<string> {
  return new Promise((resolve, reject) => {
    let sdk: KakaoSdk;
    try {
      sdk = getSdk();
    } catch (e) {
      reject(e);
      return;
    }
    sdk.Auth.login({
      scope: 'profile_nickname, profile_image, account_email',
      success: (authObj) => resolve(authObj.access_token),
      fail: (err) =>
        reject(
          new Error(
            typeof err === 'object' && err && 'error_description' in err
              ? String((err as { error_description: unknown }).error_description)
              : '카카오 로그인에 실패했어요.',
          ),
        ),
    });
  });
}

/** SDK 측 세션도 정리 (백엔드 /auth/logout 은 별도 호출). */
export function logoutFromKakao(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const sdk = getSdk();
      sdk.Auth.logout(() => resolve());
    } catch {
      // SDK 미로드 상태라도 앱 단의 로그아웃은 계속 진행.
      resolve();
    }
  });
}
