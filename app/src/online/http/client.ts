// HTTP client for the Phosom backend. All networked data flows through the
// methods exported below — keep this module the single place that knows
// about URLs, auth headers, and response shapes.
//
// Base URL comes from EXPO_PUBLIC_API_BASE_URL (e.g. https://phosom.ouor.in).
// During development you can point it at http://10.0.2.2:8080 for an
// Android emulator talking to a local server. The trailing slash is
// stripped so callers can build paths with a leading "/api/...".

import { getAccessToken, refreshAccessToken } from '../auth/tokens';

const RAW_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
    message: string,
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
    throw new Error('EXPO_PUBLIC_API_BASE_URL is not configured — set it in app.json > expo.extra or your env.');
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
    });
  };

  let token: string | null = null;
  if (attachAuth) {
    token = await getAccessToken();
    if (!token && opts.requireAuth) throw new ApiError(401, null, 'Not signed in');
  }

  let res = await send(token);

  // On 401 with an attached access token, try refresh once and retry.
  // Public endpoints also return 401 when a stale token is attached, so
  // retrying without a token would mask the fact that we've silently
  // been signed out — refresh is the right recovery for both cases.
  if (res.status === 401 && attachAuth && token) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await send(refreshed);
    } else if (opts.requireAuth) {
      throw new ApiError(401, null, 'Session expired');
    } else {
      // Refresh failed but this call didn't require auth — retry anonymously.
      res = await send(null);
    }
  }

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
    throw new ApiError(res.status, payload, msg);
  }
  return payload as T;
}

function extractErrorMessage(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const anyBody = body as Record<string, unknown>;
  if (typeof anyBody.message === 'string') return anyBody.message;
  if (typeof anyBody.error === 'string') return anyBody.error;
  return null;
}
