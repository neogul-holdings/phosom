// Tracks whether the backend is reachable from this device.
//
// The HTTP client reports outcomes here (success / network failure) and
// screens subscribe so they can swap in offline UI without polling. We
// distinguish *network* failures (DNS, refused, abort, timeout) from
// HTTP responses — a 4xx/5xx means the server *answered*, which proves
// connectivity even if the call itself failed.
//
// We only flip to 'offline' after FAILURE_THRESHOLD consecutive network
// errors, so a single flaky request doesn't tank the UX. One success
// resets the counter and flips back to 'online'.

export type Status = 'online' | 'offline' | 'unknown';

const FAILURE_THRESHOLD = 2;

/**
 * Heuristic: does this thrown value look like a network/transport error
 * rather than an HTTP response error? RN's fetch raises TypeError for
 * DNS/refused/abort cases. AbortError is its own class. The ApiError we
 * throw on non-2xx responses has a numeric `status` field — those don't
 * count, the server is alive.
 */
export function isNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof TypeError) return true;
  const name = (err as { name?: unknown }).name;
  if (name === 'AbortError' || name === 'TimeoutError') return true;
  // Some platforms surface fetch errors as plain Error with a recognisable
  // message prefix; opt them in conservatively.
  const message = (err as { message?: unknown }).message;
  if (typeof message === 'string' && /network request failed|failed to fetch/i.test(message)) {
    return true;
  }
  return false;
}

class OnlineStatusController {
  private status: Status = 'unknown';
  private listeners = new Set<(s: Status) => void>();
  private consecutiveFailures = 0;

  get(): Status {
    return this.status;
  }

  isOnline(): boolean {
    return this.status === 'online';
  }

  isOffline(): boolean {
    return this.status === 'offline';
  }

  subscribe(fn: (s: Status) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Called after any successful network round-trip — resets the failure counter. */
  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.set('online');
  }

  /**
   * Called when a request throws. Only network-shaped errors count toward
   * the offline threshold — server-returned errors are ignored because
   * they prove the server is reachable.
   */
  recordFailure(err: unknown): void {
    if (!isNetworkError(err)) return;
    this.consecutiveFailures++;
    if (this.consecutiveFailures >= FAILURE_THRESHOLD) {
      this.set('offline');
    }
  }

  private set(next: Status): void {
    if (this.status === next) return;
    this.status = next;
    for (const fn of this.listeners) {
      try {
        fn(next);
      } catch (e) {
        console.warn('OnlineStatus listener threw', e);
      }
    }
  }
}

export const OnlineStatus = new OnlineStatusController();
