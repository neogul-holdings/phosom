// 로그인 상태(accessToken + user) 를 React Context 로 노출.
// accessToken 은 메모리에만 보관 — sessionStorage 등에 두지 않아 XSS 노출을 줄임.

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { authApi, type UserProfile } from './api';
import { loginWithKakao, logoutFromKakao } from './kakao';

type AuthState = {
  user: UserProfile | null;
  accessToken: string | null;
};

type AuthContextValue = AuthState & {
  loginKakao: () => Promise<UserProfile>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, accessToken: null });

  const loginKakao = useCallback(async () => {
    const kakaoAccessToken = await loginWithKakao();
    const res = await authApi.login({
      provider: 'KAKAO',
      accessToken: kakaoAccessToken,
    });
    setState({ user: res.user, accessToken: res.accessToken });
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    const token = state.accessToken;
    setState({ user: null, accessToken: null });
    await logoutFromKakao().catch(() => {});
    if (token) await authApi.logout(token).catch(() => {});
  }, [state.accessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, loginKakao, logout }),
    [state, loginKakao, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be called inside <AuthProvider>');
  return ctx;
}
