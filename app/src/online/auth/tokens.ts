// Token storage + refresh for the Phosom main API.
//
// Access tokens live in expo-secure-store (Keychain on iOS, EncryptedSharedPreferences
// on Android) so they survive app restarts but can't be dumped from a plain
// file on disk. The access token is held in memory after first read to
// avoid hitting the secure store on every request.
//
// The refresh token does NOT live here — the main server issues it as an
// HttpOnly cookie (`Path=/api/v1/auth`) so it's invisible to JS and gets
// rotated on every reissue. The platform cookie jar carries it back to
// the server automatically; we just call `POST /api/v1/auth/reissue` with
// no body and read the new access token out of the response.
//
// Refresh is single-flighted: concurrent callers that find the token
// missing/expired share one POST /api/v1/auth/reissue.

import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'phosom.access_token';

// Tag for adb logcat / Metro filtering. All auth-related lifecycle
// events log with this prefix so the flow is greppable end-to-end.
const TAG = '[phosom:auth]';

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

export async function saveAccessToken(accessToken: string): Promise<void> {
  accessInMemory = accessToken;
  await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
}

export async function clearTokens(): Promise<void> {
  console.log(`${TAG} tokens cleared`);
  accessInMemory = null;
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  // The refresh cookie is cleared by the server (logout) or naturally on
  // its TTL — we don't manage it from JS.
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

/**
 * Refresh the access token using the HttpOnly refresh cookie. Returns the
 * new access token or null if reissue failed (no cookie, expired, etc).
 * Single-flighted — callers racing each other share the same in-flight
 * request.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    console.log(`${TAG} reissue start`);
    try {
      const base = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');
      // Body is empty — the server reads the refresh token from the
      // `Path=/api/v1/auth` cookie. credentials: 'include' is a no-op on
      // RN (cookies are jar-managed) but matches web semantics.
      const res = await fetch(`${base}/api/v1/auth/reissue`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        credentials: 'include',
      });
      if (!res.ok) {
        // Refresh cookie is bad/expired — drop the access token so the
        // next request forces a fresh login.
        console.warn(`${TAG} reissue failed http=${res.status}`);
        await clearTokens();
        return null;
      }
      const body = (await res.json()) as { success: boolean; data?: { accessToken: string } };
      const accessToken = body?.data?.accessToken;
      if (!body?.success || !accessToken) {
        console.warn(`${TAG} reissue body invalid success=${body?.success}`);
        await clearTokens();
        return null;
      }
      await saveAccessToken(accessToken);
      console.log(`${TAG} reissue ok`);
      return accessToken;
    } catch (e) {
      console.warn(`${TAG} reissue threw`, e);
      throw e;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function isSignedIn(): Promise<boolean> {
  return (await getAccessToken()) != null;
}
