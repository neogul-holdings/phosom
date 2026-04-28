'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Splash } from '@/components/common/Splash';
import { authApi } from '@/lib/api/auth';
import { usersApi } from '@/lib/api/users';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';
import { useAuthStore } from '@/store/auth';

export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const ranRef = useRef(false);

  const isInitialized = useAuthStore((s) => s.isInitialized);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const run = async () => {
      // 가드 1: OAuth 콜백 경로에서는 reissue 시도 X (콜백이 직접 인증 처리,
      // 동시 호출 시 reissue 실패가 콜백의 setAuth 결과를 덮을 수 있음)
      if (pathname?.startsWith('/oauth/')) {
        setInitialized(true);
        return;
      }

      // 가드 2: 로그인 이력 없는 첫 방문/장기 미접속자는 reissue skip
      // (RefreshToken 쿠키가 없어 어차피 401 — 백엔드 부하/스플래시 시간 절감)
      const hasLoggedIn = localStorage.getItem(STORAGE_KEYS.HAS_LOGGED_IN);
      if (!hasLoggedIn) {
        setInitialized(true);
        return;
      }

      try {
        const reissue = await authApi.reissue();
        setAccessToken(reissue.accessToken);
        const me = await usersApi.getMe();
        setUser(me);
      } catch {
        // 가드 3 (시점): reissue 진행 중 콜백이 setAuth 한 경우 보존
        if (!useAuthStore.getState().accessToken) {
          clearAuth();
          localStorage.removeItem(STORAGE_KEYS.HAS_LOGGED_IN);
        }
      } finally {
        setInitialized(true);
      }
    };

    void run();
  }, [pathname, setAccessToken, setUser, setInitialized, clearAuth]);

  if (!isInitialized) {
    return <Splash />;
  }

  return <>{children}</>;
}
