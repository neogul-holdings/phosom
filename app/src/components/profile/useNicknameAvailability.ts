// Live nickname availability check with debounce + race protection.
//
// Each keystroke schedules a debounced /check-nickname call; only the
// latest in-flight request's result is allowed to win, so a fast
// typist never sees a stale "available" flash from a previous query.
// The `idle` state is the gap between user input and the debounce
// firing — the form should disable submit during that window.

import { useEffect, useRef, useState } from 'react';

import { checkNickname, type NicknameUnavailableReason } from '@/online';

const TAG = '[phosom:user]';

export type NicknameStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'ok' }
  | { kind: 'unavailable'; reason: NicknameUnavailableReason | null }
  | { kind: 'error'; message: string };

const DEBOUNCE_MS = 350;

/** Mirror the backend's NICKNAME_REGEX rule cheaply on the client so
 *  obvious failures don't even hit the network. The server is still
 *  the source of truth — this is only a "don't bother sending it"
 *  shortcut. */
const FORMAT_RE = /^[A-Za-z0-9_가-힣]{2,12}$/;

export function useNicknameAvailability(value: string): NicknameStatus {
  const [status, setStatus] = useState<NicknameStatus>({ kind: 'idle' });
  const requestId = useRef(0);

  useEffect(() => {
    if (!value) {
      setStatus({ kind: 'idle' });
      return;
    }
    if (!FORMAT_RE.test(value)) {
      // Skip the network round-trip on obviously-bad inputs.
      setStatus({ kind: 'unavailable', reason: 'INVALID_FORMAT' });
      return;
    }
    setStatus({ kind: 'checking' });
    const myReq = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const res = await checkNickname(value);
        if (myReq !== requestId.current) return;
        if (res.available) setStatus({ kind: 'ok' });
        else setStatus({ kind: 'unavailable', reason: res.reason });
      } catch (e: any) {
        if (myReq !== requestId.current) return;
        console.warn(`${TAG} availability fetch failed`, e);
        setStatus({
          kind: 'error',
          message: e?.message ?? '확인할 수 없어요. 잠시 후 다시 시도해 주세요.',
        });
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);

  return status;
}

/** Display-friendly message for each status. Keep wording in one
 *  place so screens render consistent copy. */
export function nicknameStatusMessage(status: NicknameStatus): string | null {
  switch (status.kind) {
    case 'idle':
      return null;
    case 'checking':
      return '확인 중…';
    case 'ok':
      return '사용 가능한 닉네임이에요.';
    case 'unavailable':
      switch (status.reason) {
        case 'INVALID_FORMAT':
          return '2~12자, 한글/영문/숫자/언더스코어만 사용할 수 있어요.';
        case 'FORBIDDEN':
          return '사용할 수 없는 닉네임이에요.';
        case 'DUPLICATED':
          return '이미 사용 중인 닉네임이에요.';
        case 'RESERVED':
          return '잠시 후 사용 가능해요.';
        default:
          return '사용할 수 없는 닉네임이에요.';
      }
    case 'error':
      return status.message;
  }
}
