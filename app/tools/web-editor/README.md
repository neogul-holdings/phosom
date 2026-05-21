# Phosom Web Editor

브라우저용 `.frame.preset` 에디터 + 백엔드 업로드 기능. Cloudflare Workers 에 배포.

## 구성

- **Vite + React 19** — `src/` (브라우저 SPA)
- **Cloudflare Worker** — `worker/index.ts` (`/api/kakao-token` 프록시 + SPA 정적 자산 서빙)
- **상태 관리** — 없음. 메모리 + Context 만.

## 환경 변수

### 빌드 시 (Vite)

`.env.local` 에 작성 (gitignored). 누락 시 런타임에 즉시 throw.

| 변수 | 설명 |
|------|------|
| `VITE_API_BASE_URL` | 백엔드 API base. 예) `https://phosom.me/api/v1` |
| `VITE_KAKAO_REST_KEY` | 카카오 REST API 키 — authorize URL 의 `client_id` |
| `VITE_KAKAO_REDIRECT_URI` | 카카오 콘솔에 등록된 Redirect URI 절대 URL |
| `VITE_S3_DOMAIN`·`VITE_CLOUDFRONT_DOMAIN` | (선택) presigned `fileUrl` 의 S3 호스트 → CloudFront 치환 |

### 런타임 (Worker)

`wrangler secret put` 또는 `.dev.vars` 로 주입 (둘 다 gitignored).

| 변수 | 설명 |
|------|------|
| `KAKAO_REST_KEY` | 카카오 REST API 키 — `/oauth/token` 의 `client_id` |
| `KAKAO_CLIENT_SECRET` | (선택) Kakao 콘솔이 "사용 (필수)" 모드일 때만 |

> `KAKAO_REST_KEY` 는 본질적으로 공개 정보 (authorize URL 에 평문 노출됨) 이지만, secret 으로 관리하면 회전이 쉬워 권장.

## 개발 워크플로

### UI 만 빠르게 (Vite HMR)

```bash
npm run dev
```

이 모드에서는 워커가 안 떠 있어서 카카오 로그인은 동작하지 않는다. UI 작업에만 사용.

### 카카오 로그인 포함 풀스택 검증

```bash
# 1) Vite 빌드 산출물 생성
npm run build

# 2) worker dev 서버 — dist 를 정적 자산으로 서빙 + /api/kakao-token 처리
npm run worker:dev
```

`.dev.vars` 파일:
```
KAKAO_REST_KEY=...
KAKAO_CLIENT_SECRET=...   # 카카오 콘솔이 필요로 할 때만
```

### 배포

```bash
# 1회: 시크릿 등록
wrangler secret put KAKAO_REST_KEY
wrangler secret put KAKAO_CLIENT_SECRET   # 카카오 콘솔이 필요로 할 때만

# 배포 (build + deploy)
npm run worker:deploy
```

## 카카오 콘솔 셋업

[Kakao Developers](https://developers.kakao.com) → 내 애플리케이션:

1. **플랫폼 → Web → 사이트 도메인**:
   - `http://localhost:5173` (또는 worker dev 포트)
   - `https://phosom-editor.ouor.workers.dev`

2. **카카오 로그인 → 활성화 ON**

3. **카카오 로그인 → Redirect URI**:
   - `http://localhost:5173/oauth/callback/kakao`
   - `https://phosom-editor.ouor.workers.dev/oauth/callback/kakao`

4. **카카오 로그인 → 동의 항목**: `profile_nickname` (필수), `profile_image`·`account_email` (선택)

5. **보안 → Client Secret 코드 → 사용 설정**:
   - "사용 안 함" / "사용 (선택)" → worker 에서 `KAKAO_CLIENT_SECRET` 생략 가능
   - "사용 (필수)" → worker secret 으로 반드시 등록

## 로그인 흐름

```
사용자 클릭
  → beginKakaoLogin()          전체 페이지 redirect → kauth.kakao.com
  → (카카오 동의)              → /oauth/callback/kakao?code=&state=
  → consumeKakaoCallback()     state 검증 + code 추출
  → exchangeKakaoCode()        POST /api/kakao-token (워커 프록시)
  → authApi.login(accessToken) POST /auth/login (백엔드, accessToken 분기)
  → user·accessToken 메모리 보관 + URL 정리
```
