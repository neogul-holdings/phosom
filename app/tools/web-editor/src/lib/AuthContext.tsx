// 로그인 상태(accessToken + user) 를 React Context 로 노출.
// accessToken 은 메모리에만 보관 — sessionStorage 등에 두지 않아 XSS 노출을 줄임.
//
// 로그인 흐름 (Kakao redirect):
//   1) 사용자가 "카카오 로그인" 클릭 → beginKakaoLogin() — 전체 페이지가 카카오로 이동
//   2) 카카오 → 우리 redirect URI 로 ?code=&state= 와 함께 복귀
//   3) AuthProvider 마운트 시 consumeKakaoCallback() 로 code 추출
//   4) exchangeKakaoCode() (워커 프록시) 로 access_token 획득
//   5) authApi.login({ provider, accessToken }) 호출 → 백엔드 accessToken·user 수령
//   6) URL 의 콜백 쿼리 제거

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { authApi, type UserProfile } from './api';
import {
  beginKakaoLogin,
  clearKakaoCallbackFromUrl,
  consumeKakaoCallback,
  exchangeKakaoCode,
} from './kakao';

type AuthState = {
  user: UserProfile | null;
  accessToken: string | null;
};

type AuthContextValue = AuthState & {
  /** 로그인 진행 중(콜백 처리 포함) — UI 로딩 표시용. */
  loading: boolean;
  /** 마지막 실패 메시지(콜백에서 발생한 것 포함). null 이면 없음. */
  error: string | null;
  loginKakao: () => void;
  logout: () => Promise<void>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, accessToken: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // StrictMode 의 더블 마운트로 같은 code 가 두 번 처리되는 것을 막는다.
  const callbackHandledRef = useRef(false);

  useEffect(() => {
    if (callbackHandledRef.current) return;
    const callback = consumeKakaoCallback(window.location.search);
    if (callback.kind === 'none') return;
    callbackHandledRef.current = true;
    clearKakaoCallbackFromUrl();

    if (callback.kind === 'error') {
      setError(callback.message);
      return;
    }

    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const kakaoAccessToken = await exchangeKakaoCode(callback.code);
        const res = await authApi.login({
          provider: 'KAKAO',
          accessToken: kakaoAccessToken,
        });
        if (cancelled) return;
        setState({ user: res.user, accessToken: res.accessToken });
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : '로그인에 실패했어요.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginKakao = useCallback(() => {
    setError(null);
    setLoading(true);
    beginKakaoLogin(); // location.href 변경 — 이후 코드는 실행되지 않음
  }, []);

  const logout = useCallback(async () => {
    const token = state.accessToken;
    setState({ user: null, accessToken: null });
    if (token) await authApi.logout(token).catch(() => {});
  }, [state.accessToken]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, loading, error, loginKakao, logout, clearError }),
    [state, loading, error, loginKakao, logout, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be called inside <AuthProvider>');
  return ctx;
}
