import { ApiClientError } from './client';

const MESSAGE_BY_CODE: Record<string, string> = {
  // Common
  C001: '입력값을 확인해 주세요.',
  C003: '잠시 후 다시 시도해 주세요.',

  // User
  U002: '이미 사용 중인 닉네임입니다.',
  U003: '2~12자 한글/영문/숫자/언더스코어만 가능합니다.',
  U004: '사용할 수 없는 단어가 포함되어 있습니다.',
  U005: '최근 사용된 닉네임은 30일 후 다시 사용할 수 있습니다.',
};

const FALLBACK_MESSAGE = '오류가 발생했어요. 잠시 후 다시 시도해 주세요.';

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return MESSAGE_BY_CODE[error.code] ?? error.message ?? FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}

export function getNicknameReasonMessage(reason: string | null): string | null {
  if (!reason) return null;
  return MESSAGE_BY_CODE[reason] ?? null;
}
