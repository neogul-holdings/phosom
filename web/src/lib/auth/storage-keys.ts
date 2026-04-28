export const STORAGE_KEYS = {
  // sessionStorage — 탭 단위, OAuth 1회성 컨텍스트
  KAKAO_STATE: 'phosom:kakao-state',
  LOGIN_ERROR: 'phosom:login-error',
  PENDING_INTENT: 'phosom:pending-intent',

  // localStorage — 영구. 토큰 아닌 UX 힌트 (이전 로그인 이력)로 부팅 시 reissue skip 결정용
  HAS_LOGGED_IN: 'phosom:has-logged-in',
} as const;
