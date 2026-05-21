export const STORAGE_KEYS = {
  // sessionStorage — 탭 단위, OAuth 1회성 컨텍스트
  KAKAO_STATE: 'phosom:kakao-state',
  LOGIN_ERROR: 'phosom:login-error',
  PENDING_INTENT: 'phosom:pending-intent',
  /** 비로그인 상태에서 `/?edit_frame_id=...` 진입 시 로그인 직전까지 보관 */
  PENDING_EDIT_FRAME: 'phosom:pending-edit-frame',

  // localStorage — 영구. 토큰 아닌 UX 힌트 (이전 로그인 이력)로 부팅 시 reissue skip 결정용
  HAS_LOGGED_IN: 'phosom:has-logged-in',
} as const;
