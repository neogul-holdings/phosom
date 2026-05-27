// HTTP client for the Phosom backend. All networked data flows through the
// methods exported below — keep this module the single place that knows
// about URLs, auth headers, and response shapes.
//
// Base URL comes from EXPO_PUBLIC_API_BASE_URL (e.g. https://phosom.ouor.in).
// During development you can point it at http://10.0.2.2:8080 for an
// Android emulator talking to a local server. The trailing slash is
// stripped so callers can build paths with a leading "/api/...".
//
// Response format: detection-based. The main server (/api/v1) wraps every
// response in `{ success, message, data, code? }`; the legacy test server
// returns flat DTOs. We sniff for the `success` boolean and unwrap `data`
// when present — callers always see the inner payload regardless of which
// server replied. Once the migration finishes the legacy branch can be
// removed.
//
// Every successful round-trip and every transport-level failure feeds
// the OnlineStatus controller — that's how the rest of the app learns
// the device just lost (or regained) the server. HTTP-level errors are
// not network errors; ApiError leaves the OnlineStatus alone.

import { getAccessToken, refreshAccessToken } from '../auth/tokens';
import { isNetworkError, OnlineStatus } from '../status/OnlineStatus';

const RAW_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
    message: string,
    // Business error code from the main server's response envelope
    // (e.g. "L001", "O001"). Undefined for transport-level errors and
    // legacy server responses without a `code` field.
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** When set, a JSON body is sent with the matching Content-Type header. */
  body?: unknown;
  /** Attach the access token if we have one. Defaults to true. */
  auth?: boolean;
  /** Override auth behavior and refuse to fire without a token. 401 otherwise. */
  requireAuth?: boolean;
  signal?: AbortSignal;
};

/**
 * Core request helper. Resolves JSON responses, throws ApiError for
 * non-2xx, and returns null for 204. Callers narrow the return type
 * via generics.
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (!API_BASE_URL) {
    // Treat a missing base URL as "transport down" — the same shape as a
    // DNS failure from the caller's perspective.
    const err = new TypeError('EXPO_PUBLIC_API_BASE_URL is not configured');
    OnlineStatus.recordFailure(err);
    throw err;
  }
  const attachAuth = opts.auth !== false;
  const url = `${API_BASE_URL}${path}`;

  const send = async (token: string | null) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(url, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
      // No-op on React Native (cookies are jar-managed by the platform)
      // but documents intent and matches web behavior — the main server
      // sends its refresh token as an HttpOnly cookie scoped to /auth.
      credentials: 'include',
    });
  };

  let token: string | null = null;
  if (attachAuth) {
    token = await getAccessToken();
    if (!token && opts.requireAuth) throw new ApiError(401, null, 'Not signed in');
  }

  let res: Response;
  try {
    res = await send(token);
  } catch (e) {
    OnlineStatus.recordFailure(e);
    throw e;
  }

  // On 401 with an attached access token, try refresh once and retry.
  // Public endpoints also return 401 when a stale token is attached, so
  // retrying without a token would mask the fact that we've silently
  // been signed out — refresh is the right recovery for both cases.
  //
  // Only ONE refresh+retry is attempted. If the refreshed token ALSO gets
  // 401, the session is genuinely broken and we throw rather than entering
  // a refresh→save→retry→401 loop.
  if (res.status === 401 && attachAuth && token) {
    console.log(`[phosom:auth] 401 on ${path} → reissue retry`);
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      try {
        res = await send(refreshed);
      } catch (e) {
        OnlineStatus.recordFailure(e);
        throw e;
      }
      // Refreshed-token just got 401 again — session is genuinely
      // broken. Don't try another refresh; surface immediately.
      if (res.status === 401) {
        console.warn(`[phosom:auth] 401 persists after reissue on ${path} — giving up`);
        throw new ApiError(401, null, 'Session invalid');
      }
    } else if (opts.requireAuth) {
      throw new ApiError(401, null, 'Session expired');
    } else {
      // Refresh failed but this call didn't require auth — retry anonymously.
      try {
        res = await send(null);
      } catch (e) {
        OnlineStatus.recordFailure(e);
        throw e;
      }
    }
  }

  // The server answered, even if it's a 4xx/5xx. That counts as online.
  OnlineStatus.recordSuccess();

  if (res.status === 204) return undefined as T;

  let payload: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!res.ok) {
    const msg = extractErrorMessage(payload) ?? `${res.status} ${res.statusText}`;
    throw new ApiError(res.status, payload, msg, extractErrorCode(payload));
  }

  // Main-server envelope: `{ success, message, data, code? }`. A 2xx with
  // `success: false` is still an application-level error — surface it as
  // ApiError so callers don't silently see falsy data.
  if (isWrappedResponse(payload)) {
    if (!payload.success) {
      const msg = extractErrorMessage(payload) ?? `Request failed with success=false`;
      throw new ApiError(res.status, payload, msg, extractErrorCode(payload));
    }
    return payload.data as T;
  }

  return payload as T;
}

type WrappedResponse = {
  success: boolean;
  message?: string;
  data?: unknown;
  code?: string;
};

function isWrappedResponse(value: unknown): value is WrappedResponse {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.success === 'boolean';
}

function extractErrorMessage(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const anyBody = body as Record<string, unknown>;
  if (typeof anyBody.message === 'string') return anyBody.message;
  if (typeof anyBody.error === 'string') return anyBody.error;
  return null;
}

function extractErrorCode(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const code = (body as Record<string, unknown>).code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Wrap an online call so a transport failure (or known-offline state)
 * resolves to a fallback value instead of throwing. Use this in screens
 * that want a quiet degrade when the server is unreachable. HTTP errors
 * still bubble up — this only catches network-shaped failures.
 */
export async function withOfflineFallback<T>(
  fn: () => Promise<T>,
  fallback: T,
): Promise<T> {
  if (OnlineStatus.isOffline()) return fallback;
  try {
    return await fn();
  } catch (e) {
    if (isNetworkError(e)) return fallback;
    throw e;
  }
}

/**
 * Cheap connectivity probe. Hits a HEAD on the root URL with a short
 * timeout — the result feeds OnlineStatus via the same pathway as a
 * normal request. Safe to call on app focus or from a "retry" button.
 */
export async function probeOnline(timeoutMs = 4000): Promise<boolean> {
  if (!API_BASE_URL) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE_URL, { method: 'HEAD', signal: ctrl.signal });
    OnlineStatus.recordSuccess();
    return res.ok || res.status >= 400; // any HTTP answer = server reachable
  } catch (e) {
    OnlineStatus.recordFailure(e);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
