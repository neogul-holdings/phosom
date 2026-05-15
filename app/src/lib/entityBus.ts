// 도메인 엔티티(frame, asset)에 대한 변화를 화면 간에 전파하는 단일
// emitter.
//
// 배경
// ----
// 백엔드의 detail 엔드포인트는 isLiked / 삭제 여부를 응답에 카리지
// 않고, 클라이언트의 listing 캐시(infinite query, 홈 likedSet)는 detail
// 화면의 액션이 일어나도 자동 invalidate 되지 않는다. 그 결과 좋아요
// 토글이나 삭제가 cross-screen으로 전파되지 않아 stale 상태가 남는다.
//
// 이전엔 likeBus / deleteBus 두 모듈이 거의 동일한 Set<Listener> +
// snapshot 순회 boilerplate를 복제하고 있었다. 새 이벤트 종류가 추가될
// 때마다 같은 50줄 모듈이 늘어나는 패턴이라, 단일 emitter로 통합한 뒤
// 이벤트를 discriminated union으로 표현한다. 도메인(frame / asset)을 한
// 채널에 섞고 listener 측에서 분기한다 — 좋아요와 삭제가 거의 동일한
// listener 모양(`if (e.entity !== 'frame') return`)을 가졌기 때문.

const TAG = '[phosom:entityBus]';

/** Listing/카드의 entity 종류. id는 둘 다 string이지만 frame은 shareId
   UUID, asset은 Long PK 문자열로 의미가 다르다. */
export type EntityKind = 'frame' | 'asset';

/** 좋아요 / 삭제 이벤트의 discriminated union. 새 이벤트 종류(예:
   visibility 변경)는 여기에 한 줄 추가하고, 관심 있는 listener가
   `e.type` 분기에 분기를 더하면 된다. */
export type EntityEvent =
  | { type: 'like'; entity: EntityKind; id: string; liked: boolean }
  | { type: 'delete'; entity: EntityKind; id: string };

type Listener = (event: EntityEvent) => void;

const listeners = new Set<Listener>();

function emit(event: EntityEvent): void {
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

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 단일 모듈-레벨 emitter. 토글/삭제 진입점이 emit, 모든 listing
   hook이 subscribe 한다. */
export const entityBus = { emit, subscribe };
