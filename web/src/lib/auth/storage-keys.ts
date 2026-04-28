export const STORAGE_KEYS = {
  KAKAO_STATE: 'phosom:kakao-state',
  LOGIN_ERROR: 'phosom:login-error',
  PENDING_INTENT: 'phosom:pending-intent',
  // localStorage 전용. 토큰 아니라 단순 UX 힌트 (이전 로그인 이력) — 부팅 시 reissue skip 결정용
  HAS_LOGGED_IN: 'phosom:has-logged-in',
} as const;
