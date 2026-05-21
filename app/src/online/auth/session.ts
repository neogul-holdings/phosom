// High-level session glue: exchange a social provider credential for
// Phosom tokens, fetch the signed-in user, and surface both through a
// hook.
//
// The access token persists in expo-secure-store via ./tokens.ts; the
// refresh token rides as an HttpOnly cookie scoped to /api/v1/auth and
// is never visible to JS. This module adds:
//  - `loginWithProvider(provider, credential)` — POST /api/v1/auth/login
//  - `signOut()` — wipes tokens and user cache
//  - `useCurrentUser()` — subscribes screens to the signed-in user
//
// The current user is cached in memory; we broadcast to subscribers via
// a tiny listener list so tabs that mount after login see the user
// without a re-render flicker.
//
// The server returns its own DTO (`{ id, email, nickname, imageUrl }`).
// We adapt it to `SessionUser` (`{ id: string, name, avatarUrl }`) at
// the network boundary so the rest of the app keeps using the existing
// shape — id stringification in particular minimizes blast radius for
// places that compare user.id against frame.owner.id (still string).

import { useEffect, useState } from 'react';

import { request } from '../http/client';
import { isNetworkError, OnlineStatus } from '../status/OnlineStatus';
import { clearTokens, getAccessToken, onTokensCleared, saveAccessToken } from './tokens';

// Tag for adb logcat / Metro filtering — same prefix as tokens.ts so
// the auth flow is greppable end-to-end.
const TAG = '[phosom:auth]';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

export type LoginProvider = 'KAKAO' | 'GOOGLE';

/**
 * Either an OAuth authorization code (web flow) or an OAuth access token
 * (native SDK flow). Exactly one must be provided — the server validates
 * with `@AssertTrue isExactlyOneCredential`.
 */
export type LoginCredential =
  | { code: string; accessToken?: never }
  | { code?: never; accessToken: string };

export type LoginResult = {
  user: SessionUser;
  isNewUser: boolean;
};

// Server DTO mirrors backend/.../UserProfileResponse.java.
type ServerUserProfile = {
  id: number;
  email: string;
  nickname: string;
  imageUrl: string | null;
};

// Server DTO mirrors backend/.../LoginResponse.java (post-unwrap by
// HTTP client — the `{ success, message, data }` envelope is stripped).
type LoginResponseDto = {
  accessToken: string;
  isNewUser: boolean;
  user: ServerUserProfile;
};

let currentUser: SessionUser | null = null;
const listeners = new Set<(u: SessionUser | null) => void>();

function broadcast(user: SessionUser | null) {
  currentUser = user;
  for (const fn of listeners) fn(user);
}

// Auto-clears (e.g. failed reissue in tokens.ts) need to drop cached
// user state too, otherwise screens still think we're signed in.
onTokensCleared(() => {
  if (currentUser !== null) broadcast(null);
});

function adaptUser(profile: ServerUserProfile): SessionUser {
  return {
    id: String(profile.id),
    email: profile.email,
    name: profile.nickname,
    avatarUrl: profile.imageUrl,
  };
}

/** Exchange a social provider credential for a Phosom session. */
export async function loginWithProvider(
  provider: LoginProvider,
  credential: LoginCredential,
): Promise<LoginResult> {
  const via = 'code' in credential && credential.code ? 'code' : 'accessToken';
  console.log(`${TAG} login start provider=${provider} via=${via}`);
  try {
    const res = await request<LoginResponseDto>('/api/v1/auth/login', {
      method: 'POST',
      body: { provider, ...credential },
      // The login endpoint must not attach a stale token — it would 401
      // before the new credential gets a chance.
      auth: false,
    });
    await saveAccessToken(res.accessToken);
    const user = adaptUser(res.user);
    broadcast(user);
    console.log(`${TAG} login ok userId=${user.id} isNewUser=${res.isNewUser}`);
    return { user, isNewUser: res.isNewUser };
  } catch (e) {
    console.warn(`${TAG} login failed provider=${provider}`, e);
    throw e;
  }
}

/**
 * Sign out. Best-effort: we tell the server to revoke this access token
 * and clear the refresh cookie, but if that fails (offline, server down)
 * we still wipe local state — being signed in client-side without a
 * matching server session would be confusing.
 */
export async function signOut(): Promise<void> {
  console.log(`${TAG} signOut`);
  try {
    await request<void>('/api/v1/auth/logout', {
      method: 'POST',
      // Server tolerates missing/expired tokens and always returns 200.
      auth: true,
    });
  } catch (e) {
    // Don't propagate — local cleanup must happen regardless.
    console.warn(`${TAG} server logout failed (continuing local cleanup)`, e);
  }
  await clearTokens();
  broadcast(null);
}

/**
 * Fetch /api/v1/users/me if we have a token. Returns null if we have
 * no token at all, or if the server actively rejects us (401/403). Network
 * failures preserve the cached user — being offline is not the same as
 * being signed out, and clearing state would force the UI to flash back
 * to a signed-out shell whenever the wifi blips.
 */
export async function fetchCurrentUser(): Promise<SessionUser | null> {
  if (!(await getAccessToken())) {
    broadcast(null);
    return null;
  }
  if (OnlineStatus.isOffline()) return currentUser;
  try {
    const profile = await request<ServerUserProfile>('/api/v1/users/me', {
      requireAuth: true,
    });
    const user = adaptUser(profile);
    broadcast(user);
    return user;
  } catch (e) {
    if (isNetworkError(e)) return currentUser;
    // Server actively rejected the token (401/403/etc) — drop session.
    console.warn(`${TAG} /me rejected, clearing session`, e);
    broadcast(null);
    return null;
  }
}

/**
 * Subscribe to the current user. On mount we kick a refresh so the
 * caller gets real state; returns the cached user in the meantime.
 */
export function useCurrentUser(): SessionUser | null {
  const [user, setUser] = useState<SessionUser | null>(currentUser);
  useEffect(() => {
    listeners.add(setUser);
    fetchCurrentUser();
    return () => {
      listeners.delete(setUser);
    };
  }, []);
  return user;
}
