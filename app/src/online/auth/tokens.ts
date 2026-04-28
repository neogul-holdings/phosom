// Token storage + refresh for the Phosom API.
//
// Tokens live in expo-secure-store (Keychain on iOS, EncryptedSharedPreferences
// on Android) so they survive app restarts but can't be dumped from a plain
// file on disk. The access token is held in memory after first read to
// avoid hitting the secure store on every request.
//
// Refresh is single-flighted: concurrent callers that find the token
// missing/expired share one POST /api/auth/refresh.

import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'phosom.access_token';
const REFRESH_KEY = 'phosom.refresh_token';

let accessInMemory: string | null | undefined = undefined; // undefined = not yet read
let refreshInFlight: Promise<string | null> | null = null;

const tokensClearedListeners = new Set<() => void>();

/**
 * Subscribe to token-clear events. Fires both on explicit signOut and on
 * automatic clears triggered by a failed refresh — so higher layers (the
 * session module, screens) can drop cached user state in lockstep.
 */
export function onTokensCleared(fn: () => void): () => void {
  tokensClearedListeners.add(fn);
  return () => tokensClearedListeners.delete(fn);
}

type TokenPair = { accessToken: string; refreshToken: string };

export async function saveTokens(pair: TokenPair): Promise<void> {
  accessInMemory = pair.accessToken;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_KEY, pair.accessToken),
    SecureStore.setItemAsync(REFRESH_KEY, pair.refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  accessInMemory = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
  ]);
  for (const fn of tokensClearedListeners) {
    try {
      fn();
    } catch (err) {
      console.warn('onTokensCleared listener threw', err);
    }
  }
}

/** Returns the access token if present, or null. Does not trigger refresh. */
export async function getAccessToken(): Promise<string | null> {
  if (accessInMemory !== undefined) return accessInMemory;
  const stored = await SecureStore.getItemAsync(ACCESS_KEY);
  accessInMemory = stored ?? null;
  return accessInMemory;
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

/**
 * Refresh the access token if we have a refresh token. Returns the new
 * access token or null if we couldn't refresh. Single-flighted — callers
 * racing each other share the same in-flight request.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const refresh = await getRefreshToken();
      if (!refresh) return null;
      const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');
      const res = await fetch(`${base}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      });
      if (!res.ok) {
        // Refresh token is bad/expired — nuke both so the next request forces a login.
        await clearTokens();
        return null;
      }
      const body = (await res.json()) as { accessToken: string; refreshToken: string };
      await saveTokens(body);
      return body.accessToken;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function isSignedIn(): Promise<boolean> {
  return (await getAccessToken()) != null;
}
