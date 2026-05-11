// 카카오 로그인 redirect 플로우 헬퍼.
//
// 흐름:
//   beginKakaoLogin()  → state 생성·저장 후 kauth.kakao.com 으로 location 이동
//   (카카오 → 우리 redirect_uri 로 ?code=&state= 와 함께 돌아옴)
//   consumeKakaoCallback(search)  → state 검증 + code 추출
//   exchangeKakaoCode(code)       → 같은 origin 의 Cloudflare Worker 프록시로 토큰 교환
//
// JS SDK 는 사용하지 않는다 (2.x 가 popup login() 을 제거했고, 우리는 어차피 직접
// authorize URL 만 빌드하면 충분).

import { env } from '../env';

const KAKAO_AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';
const STATE_STORAGE_KEY = 'phosom-editor.kakao.oauth_state';

function generateState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 전체 페이지 redirect 로 카카오 로그인을 시작.
 * 호출 즉시 location.href 가 바뀌므로 이 함수 이후의 코드는 실행되지 않는다.
 */
export function beginKakaoLogin(): void {
  const state = generateState();
  sessionStorage.setItem(STATE_STORAGE_KEY, state);

  // scope 파라미터를 명시적으로 넘기지 않는다 — 그러면 카카오 콘솔의
  // "동의 항목 → 필수 동의" 설정만 동의 화면에 노출된다. 명시 시 콘솔에
  // 등록되지 않은 동의항목이 포함되면 KOE205 로 거부됨.
  const params = new URLSearchParams({
    client_id: env.kakaoRestKey,
    redirect_uri: env.kakaoRedirectUri,
    response_type: 'code',
    state,
  });
  window.location.href = `${KAKAO_AUTHORIZE_URL}?${params.toString()}`;
}

export type KakaoCallback =
  | { kind: 'none' }
  | { kind: 'error'; message: string }
  | { kind: 'code'; code: string };

/**
 * 현재 URL 의 쿼리스트링이 카카오 콜백인지 판별한다.
 * - state 누락/불일치 → error
 * - kakao 가 error 파라미터를 돌려준 경우 → error
 * - code 가 있으면 → code
 * - 아무것도 없으면 → none (일반 페이지 로드)
 */
export function consumeKakaoCallback(search: string): KakaoCallback {
  const params = new URLSearchParams(search);
  const error = params.get('error');
  if (error) {
    const desc = params.get('error_description') ?? error;
    sessionStorage.removeItem(STATE_STORAGE_KEY);
    return { kind: 'error', message: desc };
  }

  const code = params.get('code');
  if (!code) return { kind: 'none' };

  const received = params.get('state');
  const stored = sessionStorage.getItem(STATE_STORAGE_KEY);
  sessionStorage.removeItem(STATE_STORAGE_KEY);
  if (!received || !stored || received !== stored) {
    return { kind: 'error', message: 'state 불일치 — 다시 로그인해 주세요.' };
  }
  return { kind: 'code', code };
}

/**
 * 인가 code 를 워커 프록시(/api/kakao-token) 로 보내 access_token 으로 교환.
 * client_secret 은 워커 안에서만 다뤄지므로 클라이언트 번들에 노출되지 않는다.
 */
export async function exchangeKakaoCode(code: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/kakao-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, redirectUri: env.kakaoRedirectUri }),
    });
  } catch {
    throw new Error('토큰 교환 중 네트워크 오류가 발생했어요.');
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string; error_description?: string };
      if (body.error_description) detail = body.error_description;
      else if (body.error) detail = body.error;
    } catch {
      // ignore
    }
    throw new Error(`카카오 토큰 교환 실패: ${detail}`);
  }

  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error('카카오 응답에 access_token 이 없어요.');
  return body.access_token;
}

/**
 * URL 의 ?code=&state= 등 콜백 쿼리만 제거하고 history 를 정리한다.
 * 콜백 처리 직후 호출.
 */
export function clearKakaoCallbackFromUrl(): void {
  const url = new URL(window.location.href);
  for (const key of ['code', 'state', 'error', 'error_description']) {
    url.searchParams.delete(key);
  }
  window.history.replaceState({}, '', url.toString());
}
