// 좋아요 토글 상태를 화면 간에 전파하는 단순 emitter.
//
// 배경
// ----
// 백엔드의 detail 엔드포인트(GET /frames/{id}, GET /assets/{id})는
// 응답에 isLiked를 카리지 않는다. 상세 진입 시 navigating listing에서
// 받은 likedByMe seed에만 의존하는 구조라, 상세에서 좋아요를 토글해도
// 그 listing(infinite query 캐시, 홈 likedSet)이 자동 갱신되지 않는다.
// 결과적으로 같은 카드를 다시 열면 stale seed로 시작해 빈 하트가 보인다.
//
// react-query 같은 캐시 레이어를 통째로 들이지 않고 가장 가벼운 방법
// 으로 화면 간 동기화를 만든다 — 단일 모듈-레벨 emitter. 토글 진입점이
// emit, 모든 listing hook이 subscribe해서 in-memory mutate 한다.
// 도메인(frame / asset)을 한 채널에 섞고 핸들러 측에서 분기.

const TAG = '[phosom:likeBus]';

export type LikeKind = 'frame' | 'asset';

export type LikeEvent = {
  kind: LikeKind;
  /** Listing/카드의 id. frame은 shareId UUID, asset은 Long PK 문자열. */
  id: string;
  liked: boolean;
};

type Listener = (e: LikeEvent) => void;

const listeners = new Set<Listener>();

/** 좋아요 토글 진입점이 호출. 모든 listener가 동기로 받는다. */
export function emitLikeChange(event: LikeEvent): void {
  // 핸들러가 도중에 (un)subscribe 해도 안전하도록 snapshot 후 순회.
  const snapshot = Array.from(listeners);
  for (const fn of snapshot) {
    try {
      fn(event);
    } catch (err) {
      console.warn(`${TAG} listener threw`, err);
    }
  }
}

/** unsubscribe 함수를 돌려준다. useEffect cleanup에서 그대로 호출. */
export function subscribeLike(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
