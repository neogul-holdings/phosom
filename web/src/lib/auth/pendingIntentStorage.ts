import { STORAGE_KEYS } from '@/lib/auth/storage-keys';

/** OAuth 왕복 등으로 sessionStorage가 비는 환경 대비 — 둘 다 기록/제거 */
export function setPendingIntentRaw(raw: string) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEYS.PENDING_INTENT, raw);
    localStorage.setItem(STORAGE_KEYS.PENDING_INTENT, raw);
  } catch {
    try {
      localStorage.setItem(STORAGE_KEYS.PENDING_INTENT, raw);
    } catch {
      /* empty */
    }
  }
}

export function consumePendingIntentRaw(): string | null {
  if (typeof window === 'undefined') return null;
  const fromSession = sessionStorage.getItem(STORAGE_KEYS.PENDING_INTENT);
  const fromLocal = localStorage.getItem(STORAGE_KEYS.PENDING_INTENT);
  const raw = fromSession || fromLocal || null;
  try {
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
    localStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
  } catch {
    /* empty */
  }
  return raw;
}

export function setPendingEditFrameRaw(raw: string) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(STORAGE_KEYS.PENDING_EDIT_FRAME, raw);
    localStorage.setItem(STORAGE_KEYS.PENDING_EDIT_FRAME, raw);
  } catch {
    try {
      localStorage.setItem(STORAGE_KEYS.PENDING_EDIT_FRAME, raw);
    } catch {
      /* empty */
    }
  }
}

export function consumePendingEditFrameRaw(): string | null {
  if (typeof window === 'undefined') return null;
  const fromSession = sessionStorage.getItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
  const fromLocal = localStorage.getItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
  const raw = fromSession || fromLocal || null;
  try {
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
    localStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
  } catch {
    /* empty */
  }
  return raw;
}

export function clearPendingEditFrameRaw() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
    localStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
  } catch {
    /* empty */
  }
}

export function clearAllPendingAuthIntents() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
    localStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
    localStorage.removeItem(STORAGE_KEYS.PENDING_EDIT_FRAME);
  } catch {
    /* empty */
  }
}

export function clearPendingIntentRaw() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
    localStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
  } catch {
    /* empty */
  }
}
