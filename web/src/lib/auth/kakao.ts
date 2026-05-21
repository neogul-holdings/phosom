import { STORAGE_KEYS } from './storage-keys';

const KAKAO_AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';

function generateState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildKakaoAuthUrl(): string {
  const clientId = process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID;
  const redirectUri = process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    throw new Error(
      'Kakao OAuth env vars (NEXT_PUBLIC_KAKAO_CLIENT_ID, NEXT_PUBLIC_KAKAO_REDIRECT_URI) are not set.',
    );
  }

  const state = generateState();
  sessionStorage.setItem(STORAGE_KEYS.KAKAO_STATE, state);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
  });

  return `${KAKAO_AUTHORIZE_URL}?${params.toString()}`;
}

export function consumeKakaoState(received: string | null): boolean {
  const stored = sessionStorage.getItem(STORAGE_KEYS.KAKAO_STATE);
  sessionStorage.removeItem(STORAGE_KEYS.KAKAO_STATE);
  if (!stored || !received) return false;
  return stored === received;
}
