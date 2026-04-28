'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { authApi } from '@/lib/api/auth';
import { ApiClientError } from '@/lib/api/client';
import { consumeKakaoState } from '@/lib/auth/kakao';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';
import { useAuthStore } from '@/store/auth';

const ERROR_MESSAGES: Record<string, string> = {
  O001: '지원하지 않는 소셜 로그인입니다.',
  O002: '카카오 로그인 인증에 실패했어요. 다시 시도해 주세요.',
  O003: '카카오 로그인 요청이 올바르지 않습니다.',
  O004: '카카오 서버 응답에 문제가 있어요. 잠시 후 다시 시도해 주세요.',
  C001: '입력값이 올바르지 않습니다.',
  C003: '서버 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
  STATE_MISMATCH: '보안 검증에 실패했어요. 다시 시도해 주세요.',
  CODE_MISSING: '카카오 로그인 응답이 올바르지 않습니다.',
  KAKAO_DENIED: '카카오 로그인이 취소되었어요.',
  UNKNOWN: '로그인 중 오류가 발생했어요. 다시 시도해 주세요.',
};

function messageForCode(code: string): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN;
}

function LoadingFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-[#F8F5F0]">
      <div className="w-12 h-12 border-4 border-[#FF7A00] border-t-transparent rounded-full animate-spin" />
      <p className="mt-4 text-sm font-medium text-gray-500">로그인 중...</p>
    </div>
  );
}

function KakaoCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ranRef = useRef(false);

  const setAuth = useAuthStore((s) => s.setAuth);
  const setWelcomeBannerPending = useAuthStore(
    (s) => s.setWelcomeBannerPending,
  );

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const kakaoError = searchParams.get('error');

    const fail = (key: string) => {
      sessionStorage.setItem(STORAGE_KEYS.LOGIN_ERROR, messageForCode(key));
      router.replace('/');
    };

    const run = async () => {
      if (kakaoError) {
        fail('KAKAO_DENIED');
        return;
      }

      if (!consumeKakaoState(state)) {
        fail('STATE_MISMATCH');
        return;
      }

      if (!code) {
        fail('CODE_MISSING');
        return;
      }

      try {
        const data = await authApi.login({ provider: 'KAKAO', code });
        setAuth(data.accessToken, data.user);
        if (data.isNewUser) {
          setWelcomeBannerPending(true);
        }
        router.replace('/');
      } catch (e) {
        const errorCode = e instanceof ApiClientError ? e.code : 'UNKNOWN';
        fail(errorCode);
      }
    };

    void run();
  }, [router, searchParams, setAuth, setWelcomeBannerPending]);

  return <LoadingFallback />;
}

export default function KakaoCallbackPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <KakaoCallbackInner />
    </Suspense>
  );
}
