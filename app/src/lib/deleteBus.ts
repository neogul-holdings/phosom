// 삭제 이벤트를 화면 간에 전파하는 단순 emitter.
//
// 배경
// ----
// 프레임/스티커 상세에서 삭제 후 router.back으로 돌아갈 때, 마이페이지·
// 탐색의 그리드(useInfiniteFrameQuery / useInfiniteAssetQuery)는 자체
// 캐시를 들고 있어 삭제된 카드가 stale로 남는다. 동일 화면에서 일어난
// 삭제는 인-인스턴스 mutate로 자기-청소하지만, 다른 화면 인스턴스에는
// 영향이 가지 않는다.
//
// likeBus와 같은 패턴 — 모듈-레벨 emitter 하나로 broadcast, listing
// hook들이 subscribe해서 in-memory filter out. 도메인(frame / asset)을
// 한 채널에 섞고 핸들러 측에서 분기.

const TAG = '[phosom:deleteBus]';

export type DeleteKind = 'frame' | 'asset';

export type DeleteEvent = {
  kind: DeleteKind;
  /** Listing/카드의 id. frame은 shareId UUID, asset은 Long PK 문자열. */
  id: string;
};

type Listener = (e: DeleteEvent) => void;

const listeners = new Set<Listener>();

/** 삭제 진입점이 성공 후 호출. 모든 listener가 동기로 받는다. */
export function emitDeleteChange(event: DeleteEvent): void {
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
export function subscribeDelete(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
