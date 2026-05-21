'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { authApi } from '@/lib/api/auth';
import { usersApi } from '@/lib/api/users';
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
      router.replace('/');
      toast.success('로그아웃되었어요');
    }
  };

  // 탈퇴 실패는 호출부에서 처리해야 하므로 logout과 달리 catch하지 않음.
  // 성공 시에만 클라이언트 상태 정리 (실패한 사용자는 로그인 상태 유지).
  const withdraw = async () => {
    await usersApi.withdraw();
    clearAuth();
    queryClient.clear();
    router.replace('/');
    toast.success('회원 탈퇴가 완료되었어요');
  };

  return {
    ...state,
    logout,
    withdraw,
  };
}
