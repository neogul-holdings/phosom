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

import { authApi, usersApi, type UserProfile } from './api';
import {
  beginKakaoLogin,
  clearKakaoCallbackFromUrl,
  consumeKakaoCallback,
  exchangeKakaoCode,
} from './kakao';

// 로컬에서 "이전에 한 번이라도 로그인했음" 만 표시 — 토큰 자체는 저장하지 않음.
// 첫 방문자가 매번 /auth/reissue 401 을 맞지 않도록 가드 용도.
const HAS_LOGGED_IN_KEY = 'phosom-editor.has-logged-in';

function markLoggedIn() {
  try { localStorage.setItem(HAS_LOGGED_IN_KEY, '1'); } catch { /* private mode */ }
}
function clearLoggedInFlag() {
  try { localStorage.removeItem(HAS_LOGGED_IN_KEY); } catch { /* ignore */ }
}
function hasLoggedInBefore(): boolean {
  try { return localStorage.getItem(HAS_LOGGED_IN_KEY) === '1'; } catch { return false; }
}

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

  // StrictMode 의 더블 마운트로 초기화가 두 번 돌지 않도록 가드.
  const bootHandledRef = useRef(false);

  useEffect(() => {
    if (bootHandledRef.current) return;
    bootHandledRef.current = true;

    let cancelled = false;
    const callback = consumeKakaoCallback(window.location.search);

    // 분기 1: 카카오 콜백이 있으면 그쪽이 우선 — code → token → 백엔드 로그인.
    if (callback.kind !== 'none') {
      clearKakaoCallbackFromUrl();
      if (callback.kind === 'error') {
        setError(callback.message);
        return;
      }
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
          markLoggedIn();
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
    }

    // 분기 2: 콜백이 없고 이전 로그인 흔적이 있으면 Refresh 쿠키로 세션 복구.
    if (!hasLoggedInBefore()) return;

    setLoading(true);
    (async () => {
      try {
        const reissue = await authApi.reissue();
        const me = await usersApi.getMe(reissue.accessToken);
        if (cancelled) return;
        setState({ user: me, accessToken: reissue.accessToken });
      } catch {
        // refresh cookie 만료/누락 — 조용히 비로그인 상태로.
        if (cancelled) return;
        clearLoggedInFlag();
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
    clearLoggedInFlag();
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
