// 빌드 시 Vite 가 inline 하는 환경 변수의 타입 안전 접근자.
// 필수 변수는 누락 시 즉시 throw 해서 런타임 실패 지점을 앞당긴다.

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `${name} is not set. Define it in app/tools/web-editor/.env.local (see .env.example).`,
    );
  }
  return value;
}

export const env = {
  apiBaseUrl: required('VITE_API_BASE_URL', import.meta.env.VITE_API_BASE_URL),
  /** 카카오 REST API 키 — authorize URL 의 client_id. JS SDK 키와 다름. */
  kakaoRestKey: required('VITE_KAKAO_REST_KEY', import.meta.env.VITE_KAKAO_REST_KEY),
  /** 카카오 콘솔에 등록된 Redirect URI. 절대 URL. */
  kakaoRedirectUri: required(
    'VITE_KAKAO_REDIRECT_URI',
    import.meta.env.VITE_KAKAO_REDIRECT_URI,
  ),
  // 선택 — 둘 다 있어야 도메인 치환 동작.
  s3Domain: import.meta.env.VITE_S3_DOMAIN ?? '',
  cloudfrontDomain: import.meta.env.VITE_CLOUDFRONT_DOMAIN ?? '',
} as const;
