// User-domain API wrappers (`/api/v1/users/...`).
//
// Three endpoints power the member-features flow:
//   - GET   /users/check-nickname (live availability check)
//   - PATCH /users/me              (profile update)
//   - DELETE /users/me             (withdraw)
//
// The `me` profile fetch lives in auth/session.ts because it's tied to
// the signed-in user broadcast there; this module covers the rest.

import { request } from './http/client';
import { clearTokens } from './auth/tokens';

const TAG = '[phosom:user]';

/**
 * Mirrors `NicknameValidationResult` on the backend. The server sends
 * the enum name as the `reason` field when `available` is false.
 */
export type NicknameUnavailableReason =
  | 'INVALID_FORMAT'
  | 'FORBIDDEN'
  | 'DUPLICATED'
  | 'RESERVED';

export type NicknameAvailability = {
  available: boolean;
  /** null when available; matches one of NicknameUnavailableReason otherwise. */
  reason: NicknameUnavailableReason | null;
};

/**
 * Live availability check — never throws on 4xx, just returns the
 * result. The endpoint is `permitAll` so it works pre-login too
 * (signup flow consumes it).
 */
export async function checkNickname(nickname: string): Promise<NicknameAvailability> {
  const qs = `nickname=${encodeURIComponent(nickname)}`;
  console.log(`${TAG} checkNickname "${nickname}"`);
  const res = await request<NicknameAvailability>(
    `/api/v1/users/check-nickname?${qs}`,
    { auth: false },
  );
  console.log(
    `${TAG} checkNickname "${nickname}" → ${res.available ? 'OK' : `unavailable (${res.reason})`}`,
  );
  return res;
}

// Server profile DTO — duplicate-but-local copy of the same shape used
// in auth/session.ts. Kept private here to avoid coupling to that
// module's adapter; the public PATCH return is the same shape so
// callers re-use SessionUser via the session module's broadcast.
type ServerUserProfile = {
  id: number;
  email: string;
  nickname: string;
  imageUrl: string | null;
};

export type UpdateProfileInput = {
  nickname?: string;
  imageUrl?: string;
};

/**
 * Patch the signed-in user's profile. Fields left undefined are not
 * touched server-side. Returns the post-update profile in server
 * shape — callers usually push the result through session's
 * `adaptUser` to refresh the broadcast.
 */
export async function updateProfile(input: UpdateProfileInput): Promise<ServerUserProfile> {
  console.log(
    `${TAG} updateProfile fields=${Object.keys(input)
      .filter((k) => (input as Record<string, unknown>)[k] !== undefined)
      .join(',')}`,
  );
  return request<ServerUserProfile>('/api/v1/users/me', {
    method: 'PATCH',
    body: input,
    requireAuth: true,
  });
}

/**
 * Withdraw the signed-in user. Server side this PII-purges the user,
 * locks the nickname for 30 days, and clears the refresh-cookie. The
 * client wipes its own tokens regardless of HTTP outcome — being
 * signed-in client-side without a server account would break later
 * calls in confusing ways.
 */
export async function withdrawAccount(): Promise<void> {
  console.log(`${TAG} withdrawAccount`);
  try {
    await request<void>('/api/v1/users/me', {
      method: 'DELETE',
      requireAuth: true,
    });
  } catch (e) {
    console.warn(`${TAG} withdraw HTTP failed (continuing local cleanup)`, e);
  }
  // Local cleanup mirrors signOut(); session.ts listens on
  // onTokensCleared so the SessionUser broadcast resets too.
  await clearTokens();
}
