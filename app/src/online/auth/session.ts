// High-level session glue: exchange a Google ID token for Phosom tokens,
// fetch the signed-in user, and surface both through a hook.
//
// Tokens persist in expo-secure-store via ./tokens.ts. This module adds:
//  - `loginWithGoogle(idToken)` — the /api/auth/google round-trip
//  - `signOut()` — wipes tokens and user cache
//  - `useCurrentUser()` — subscribes screens to the signed-in user
//
// The current user is cached in memory; we broadcast to subscribers via
// a tiny listener list so tabs that mount after login see the user
// without a re-render flicker.

import { useEffect, useState } from 'react';

import { request } from '../http/client';
import { isNetworkError, OnlineStatus } from '../status/OnlineStatus';
import { clearTokens, getAccessToken, onTokensCleared, saveAccessToken } from './tokens';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

type LoginResponse = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
};

let currentUser: SessionUser | null = null;
const listeners = new Set<(u: SessionUser | null) => void>();

function broadcast(user: SessionUser | null) {
  currentUser = user;
  for (const fn of listeners) fn(user);
}

// Auto-clears (e.g. failed refresh in tokens.ts) need to drop cached user
// state too, otherwise screens still think we're signed in.
onTokensCleared(() => {
  if (currentUser !== null) broadcast(null);
});

/** Exchange a Google ID token for a server session. */
export async function loginWithGoogle(idToken: string): Promise<SessionUser> {
  const res = await request<LoginResponse>('/api/auth/google', {
    method: 'POST',
    body: { idToken },
  });
  // Refresh token now arrives as an HttpOnly cookie on the same response;
  // we just persist the access token in SecureStore.
  await saveAccessToken(res.accessToken);
  broadcast(res.user);
  return res.user;
}

export async function signOut(): Promise<void> {
  await clearTokens();
  broadcast(null);
}

/**
 * Fetch /api/me if we have a token. Returns null if we have no token at
 * all, or if the server actively rejects us (401/403, etc). Network
 * failures preserve the cached user — being offline is not the same as
 * being signed out, and clearing state would force the UI to flash
 * back to a signed-out shell whenever the wifi blips.
 */
export async function fetchCurrentUser(): Promise<SessionUser | null> {
  if (!(await getAccessToken())) {
    broadcast(null);
    return null;
  }
  if (OnlineStatus.isOffline()) return currentUser;
  try {
    const user = await request<SessionUser>('/api/me', { requireAuth: true });
    broadcast(user);
    return user;
  } catch (e) {
    if (isNetworkError(e)) return currentUser;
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
