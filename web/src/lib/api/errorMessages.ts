import { ApiClientError } from './client';
import { TERMS } from '../constants/terms';

const MESSAGE_BY_CODE: Record<string, string> = {
  // Common
  C001: '입력값을 확인해 주세요.',
  C003: '잠시 후 다시 시도해 주세요.',

  // Auth
  A003: '인증 정보가 올바르지 않아요. 다시 로그인해 주세요.',
  A004: '로그인 세션이 만료되었어요. 다시 로그인해 주세요.',
  A006: '로그아웃된 세션이에요. 다시 로그인해 주세요.',
  A007: '로그인 세션이 만료되었어요. 다시 로그인해 주세요.',
  A008: '허용되지 않은 요청이에요.',

  // OAuth
  O001: '지원하지 않는 로그인 방식입니다.',
  O002: '소셜 로그인 인증에 실패했어요. 다시 시도해 주세요.',
  O004: '소셜 로그인 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해 주세요.',

  // User
  U002: '이미 사용 중인 닉네임입니다.',
  U003: '2~12자 한글/영문/숫자/언더스코어만 가능합니다.',
  U004: '사용할 수 없는 단어가 포함되어 있습니다.',
  U005: '최근 사용된 닉네임은 30일 후 다시 사용할 수 있습니다.',
  U007: '닉네임 자동 생성에 실패했어요. 잠시 후 다시 시도해 주세요.',

  // Photo
  P001: '사진을 찾을 수 없거나 권한이 없어요.',

  // Frame / Asset
  F001: '프레임을 찾을 수 없거나 권한이 없어요.',
  AS001: TERMS.ASSET.DELETED.replace('삭제되었어요', '찾을 수 없거나 권한이 없어요.'),
  AS002: `공개 ${TERMS.ASSET.NAME}은 이름이 필요해요.`,
  CA001: '존재하지 않는 카테고리예요.',
};

const FALLBACK_MESSAGE = '오류가 발생했어요. 잠시 후 다시 시도해 주세요.';

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return MESSAGE_BY_CODE[error.code] ?? error.message ?? FALLBACK_MESSAGE;
  }
  if (error instanceof Error) {
    return error.message || FALLBACK_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}

export function getNicknameReasonMessage(reason: string | null): string | null {
  if (!reason) return null;
  return MESSAGE_BY_CODE[reason] ?? null;
}
