// 그리드 탭/서브뷰의 공통 props 시그니처. 마이페이지 4탭과 탐색 2개
// 그리드 컴포넌트가 같은 모양으로 정렬되어, 새 그리드가 추가될 때
// 의문 없이 같은 패턴을 따를 수 있게 한다.
//
// 도메인 T는 각 탭마다 다르다 (Frame / AssetItem / CapturedPhotoRecord
// 등). 탭 컴포넌트 내부에서 renderItem이 MediaCard로 변환하므로 호출처
// 는 데이터와 액션만 넘기면 된다 — 도메인 어댑터 컴포넌트를 만들지
// 않는다는 마스터 플랜 원칙을 유지한다.
//
// 빈 상태(empty)·라벨·아이콘은 탭마다 고유 메시지를 갖기 때문에 props
// 가 아닌 탭 내부에서 정의한다. 호출처가 매번 같은 메시지를 보내는
// 보일러플레이트를 제거하는 의도적 선택.

import type { ReactNode } from 'react';

export type GridSubViewProps<T> = {
  /** 그리드에 표시할 아이템 목록. */
  items: T[];
  /** 카드 진입 콜백. */
  onOpen: (item: T) => void;
  /** 카드 길게 누르기 (삭제 등). 미지정 시 long press 비활성. */
  onLongPress?: (item: T) => void;
  /**
   * items 뒤에 추가로 그릴 카드들. FramesTab의 로컬 preset처럼 다른
   * 도메인의 아이템이 같은 그리드에 끼어들 때 호출처가 미리 MediaCard
   * 노드를 만들어 전달한다 — 도메인 결합을 호출처에 가둔다.
   */
  trailing?: ReactNode[];
  /** 무한 스크롤 hook의 초기 로드 상태 (선택). 사용하지 않는 도메인은 생략. */
  initialLoading?: boolean;
  /** 추가 페이지 페치 중 (선택). */
  loadingMore?: boolean;
};
