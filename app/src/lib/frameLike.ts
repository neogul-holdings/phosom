// 프레임 좋아요/취소 토글 워크플로의 공통 코어.
//
// 같은 5단계가 useHomeLikedFrames와 useFrameDetailLike에 거의 그대로
// 복사돼 있었다:
//   1. 오프라인이면 토스트만 → 즉시 종료
//   2. 비로그인이면 promptLogin → 즉시 종료
//   3. 옵티미스틱으로 로컬 상태 토글
//   4. likeFrame / unlikeFrame API 호출
//   5. 실패 시 롤백 + alertActionFailed
//
// 두 호출처가 보유한 state 모델은 다르다(Set<id> vs Frame 객체) —
// 그래서 hook 형태로 묶지 않고 호출자가 옵티미스틱/롤백 콜백을
// 주입하는 순수 async 함수로 추출했다. 모듈-레벨 toast/dialog
// 컨트롤러를 쓰므로 React 트리 밖에서도 호출 가능.

import { isSignedIn, likeFrame, unlikeFrame } from '@/online';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';
import { entityBus } from '@/lib/entityBus';
import { getToastController } from '@/lib/toastController';

const TAG = '[phosom:frames]';

export type ToggleFrameLikeArgs = {
  /** Frame.id (shareId) — 로그용. */
  frameId: string;
  /** Frame.serverId (Long PK as string) — like/unlike API 인자. */
  serverId: string;
  /** 토글 직전 좋아요 상태. 롤백 시 이 값으로 복원. */
  wasLiked: boolean;
  /** 현재 온라인 여부. false면 토스트만 띄우고 종료. */
  online: boolean;
  /** 옵티미스틱 적용. 받은 next 값으로 로컬 상태를 업데이트한다. */
  applyOptimistic: (next: boolean) => void;
  /** 실패 시 호출. wasLiked 값을 받아 원상태로 복원한다. */
  applyRollback: (restored: boolean) => void;
};

/**
 * Run the standard like/unlike toggle. Returns:
 *   - `'skipped'` when offline / not signed in (no API call attempted)
 *   - `'ok'`      when the API call succeeded
 *   - `'failed'`  when the API call failed and rollback was applied
 *
 * Caller's optimistic state is left in the new state on success and
 * rolled back to wasLiked on failure.
 */
export async function toggleFrameLike(
  args: ToggleFrameLikeArgs,
): Promise<'skipped' | 'ok' | 'failed'> {
  if (!args.online) {
    getToastController().show({
      kind: 'info',
      message: '오프라인이라 좋아요는 잠시 쉬어가요.',
    });
    return 'skipped';
  }
  if (!(await isSignedIn())) {
    promptLogin('좋아요를 누르려면 먼저 로그인해 주세요.');
    return 'skipped';
  }
  const next = !args.wasLiked;
  console.log(
    `${TAG} like toggle id=${args.frameId} serverId=${args.serverId} → ${next ? 'like' : 'unlike'}`,
  );
  args.applyOptimistic(next);
  try {
    if (next) await likeFrame(args.serverId);
    else await unlikeFrame(args.serverId);
    console.log(`${TAG} like ok id=${args.frameId} liked=${next}`);
    // 다른 화면(explore/홈/마이페이지)이 같은 frame을 들고 있을 때
    // listing의 stale likedByMe도 같이 갱신되도록 broadcast.
    entityBus.emit({ type: 'like', entity: 'frame', id: args.frameId, liked: next });
    return 'ok';
  } catch (e) {
    console.warn(`${TAG} like failed id=${args.frameId}`, e);
    args.applyRollback(args.wasLiked);
    alertActionFailed('좋아요 실패', e);
    return 'failed';
  }
}
