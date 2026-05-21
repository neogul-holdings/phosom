'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { Splash } from '@/components/common/Splash';
import { authApi } from '@/lib/api/auth';
import { usersApi } from '@/lib/api/users';
import { framesApi } from '@/lib/api/frames';
import { assetsApi } from '@/lib/api/assets';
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
  const setLikedFrameIds = useAuthStore((s) => s.setLikedFrameIds);
  const setLikedAssetIds = useAuthStore((s) => s.setLikedAssetIds);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const run = async () => {
      // 가드 1: OAuth 콜백 경로에서는 reissue 시도 X
      if (pathname?.startsWith('/oauth/')) {
        setInitialized(true);
        return;
      }

      // 가드 2: 로그인 이력 없는 첫 방문/장기 미접속자는 reissue skip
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

        // 전역 찜 목록 동기화
        try {
          const [framesData, assetsData] = await Promise.all([
            framesApi.getLikedFrames({ size: 100 }),
            assetsApi.getLikedAssets({ size: 100 })
          ]);
          setLikedFrameIds((framesData.content || []).map((f: any) => f.id));
          setLikedAssetIds((assetsData.content || []).map((a: any) => a.id));
        } catch (e) {
          console.error("Failed to sync favorites during initialization:", e);
        }
      } catch {
        if (!useAuthStore.getState().accessToken) {
          clearAuth();
        }
      } finally {
        setInitialized(true);
      }
    };

    void run();
  }, [pathname, setAccessToken, setUser, setInitialized, clearAuth, setLikedFrameIds, setLikedAssetIds]);

  if (!isInitialized) {
    return <Splash />;
  }

  return <>{children}</>;
}
