/**
 * 서비스 전반에서 공통으로 사용되는 용어를 관리하는 상수 파일입니다.
 * 향후 용어 변경이나 다국어 지원(i18n) 도입 시 유지보수를 용이하게 합니다.
 */

export const TERMS = {
  ASSET: {
    NAME: '스티커',
    CREATE: '나만의 스티커 만들기',
    EDIT: '스티커 수정',
    INFO: '스티커 정보 입력',
    TITLE: '스티커 이름',
    DESC: '스티커 설명',
    SUCCESS: '나만의 스티커가 안전하게 보관되었습니다.',
    EMPTY: '제작한 스티커가 없습니다.',
    BROWSE: '스티커 탐색',
    MY: '내 스티커',
    DEFAULT: '기본 스티커',
    RECOMMENDED: '추천 스티커',
    DELETED: '스티커가 삭제되었어요',
    UPDATED: '스티커가 수정되었어요',
  },
  BG_REMOVAL: {
    LABEL: '배경 제거',
    COMPARE: '배경 제거 비교',
  },
} as const;
