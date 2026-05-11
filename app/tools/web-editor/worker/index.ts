// Cloudflare Worker 엔트리포인트.
//
// 두 가지 책임만 가짐:
//   1) POST /api/kakao-token  — 클라이언트가 받은 인가 code 를 카카오 토큰 엔드포인트
//      로 교환해 access_token 만 돌려준다. client_secret 은 워커 시크릿 스토어에서
//      읽으므로 클라이언트 번들에 노출되지 않는다.
//   2) 그 외 경로 — Vite 빌드 산출물(./dist)을 정적 자산으로 서빙. wrangler.toml 의
//      assets.not_found_handling = "single-page-application" 이 라우팅 폴백을
//      처리하므로 /oauth/callback/kakao 같은 SPA 경로도 index.html 로 떨어진다.

export interface Env {
  ASSETS: Fetcher;
  /** 카카오 REST API 키. wrangler secret 또는 .dev.vars 로 주입. */
  KAKAO_REST_KEY?: string;
  /** Optional. Kakao 콘솔 "Client Secret" 모드가 사용/필수 일 때만 설정. */
  KAKAO_CLIENT_SECRET?: string;
}

type TokenRequestBody = {
  code?: string;
  redirectUri?: string;
};

const ALLOWED_METHODS = 'POST, OPTIONS';

/** 카카오 token 응답 중 클라이언트에 노출해도 안전한 필드만 추려 반환. */
type SafeTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
};

function jsonResponse(body: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

async function handleKakaoTokenExchange(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') {
    // 같은 origin 에서 호출하므로 preflight 가 발생하지 않지만, 디버그 편의로 응답.
    return new Response(null, {
      status: 204,
      headers: { Allow: ALLOWED_METHODS },
    });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405, { Allow: ALLOWED_METHODS });
  }
  if (!env.KAKAO_REST_KEY) {
    return jsonResponse({ error: 'kakao_rest_key_not_configured' }, 500);
  }

  let body: TokenRequestBody;
  try {
    body = (await request.json()) as TokenRequestBody;
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const { code, redirectUri } = body;
  if (!code || !redirectUri) {
    return jsonResponse({ error: 'missing_code_or_redirect_uri' }, 400);
  }

  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: env.KAKAO_REST_KEY,
    redirect_uri: redirectUri,
    code,
  });
  if (env.KAKAO_CLIENT_SECRET) params.set('client_secret', env.KAKAO_CLIENT_SECRET);

  const kakaoRes = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
    body: params.toString(),
  });

  // 카카오 에러는 상태 코드와 본문을 그대로 forward — 디버그에 도움.
  if (!kakaoRes.ok) {
    const text = await kakaoRes.text();
    return new Response(text, {
      status: kakaoRes.status,
      headers: { 'Content-Type': kakaoRes.headers.get('Content-Type') ?? 'text/plain' },
    });
  }

  const raw = (await kakaoRes.json()) as Record<string, unknown>;
  const safe: SafeTokenResponse = {
    access_token: String(raw.access_token),
    token_type: String(raw.token_type ?? 'bearer'),
    expires_in: Number(raw.expires_in ?? 0),
    scope: raw.scope ? String(raw.scope) : undefined,
  };
  return jsonResponse(safe);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/kakao-token') {
      return handleKakaoTokenExchange(request, env);
    }

    // 그 외 — 정적 자산 + SPA 폴백
    return env.ASSETS.fetch(request);
  },
};
