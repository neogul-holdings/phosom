'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useShallow } from 'zustand/react/shallow';
import { authApi } from '@/lib/api/auth';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';
import { useAuthStore } from '@/store/auth';

export function useAuth() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const state = useAuthStore(
    useShallow((s) => ({
      accessToken: s.accessToken,
      user: s.user,
      isAuthenticated: s.isAuthenticated,
      isInitialized: s.isInitialized,
    })),
  );

  const clearAuth = useAuthStore((s) => s.clearAuth);

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // 네트워크/서버 실패해도 클라이언트 상태는 무조건 정리
    } finally {
      clearAuth();
      queryClient.clear();
      if (typeof window !== 'undefined') {
        localStorage.removeItem(STORAGE_KEYS.HAS_LOGGED_IN);
      }
      router.replace('/');
    }
  };

  return {
    ...state,
    logout,
  };
}
