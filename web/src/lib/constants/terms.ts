/**
 * 서비스 전반에서 공통으로 사용되는 용어를 관리하는 상수 파일입니다.
 * 향후 용어 변경이나 다국어 지원(i18n) 도입 시 유지보수를 용이하게 합니다.
 */

export const TERMS = {
  ASSET: {
    NAME: '에셋',
    CREATE: '나만의 에셋 만들기',
    EDIT: '에셋 수정',
    INFO: '에셋 정보 입력',
    TITLE: '에셋 이름',
    DESC: '에셋 설명',
    SUCCESS: '나만의 에셋이 안전하게 보관되었습니다.',
    EMPTY: '제작한 에셋이 없습니다.',
    BROWSE: '에셋 탐색',
    MY: '내 에셋',
    DEFAULT: '기본 에셋',
    RECOMMENDED: '추천 에셋',
    DELETED: '에셋이 삭제되었어요',
    UPDATED: '에셋이 수정되었어요',
  },
  BG_REMOVAL: {
    LABEL: '배경 제거',
    COMPARE: '배경 제거 비교',
  },
} as const;
