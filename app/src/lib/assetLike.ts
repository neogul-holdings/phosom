// 스티커(asset) 좋아요/취소 토글 워크플로의 공통 코어.
//
// frameLike.toggleFrameLike의 자매 helper — 동일한 5단계를 따른다:
//   1. 오프라인이면 토스트만 → 즉시 종료
//   2. 비로그인이면 promptLogin → 즉시 종료
//   3. 옵티미스틱으로 로컬 상태 토글
//   4. likeAsset / unlikeAsset API 호출
//   5. 실패 시 롤백 + alertActionFailed, 성공 시 entityBus broadcast
//
// 호출자가 보유한 state 모델이 다를 수 있으므로(`asset-detail`의
// boolean state vs 미래의 grid Set<id> 같은 형태), hook으로 묶지 않고
// 옵티미스틱/롤백 콜백을 주입받는 순수 async 함수로 둔다. 모듈-레벨
// toast/dialog 컨트롤러를 쓰므로 React 트리 밖에서도 호출 가능.

import { isSignedIn, likeAsset, unlikeAsset } from '@/online';
import { alertActionFailed, promptLogin } from '@/lib/dialogs';
import { entityBus } from '@/lib/entityBus';
import { getToastController } from '@/lib/toastController';

const TAG = '[phosom:assets]';

export type ToggleAssetLikeArgs = {
  /** AssetItem.id — listing/카드의 식별자이자 like/unlike API의 인자. */
  assetId: string;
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
export async function toggleAssetLike(
  args: ToggleAssetLikeArgs,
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
    `${TAG} like toggle id=${args.assetId} → ${next ? 'like' : 'unlike'}`,
  );
  args.applyOptimistic(next);
  try {
    if (next) await likeAsset(args.assetId);
    else await unlikeAsset(args.assetId);
    console.log(`${TAG} like ok id=${args.assetId} liked=${next}`);
    // 탐색/마이페이지의 asset listing 캐시도 같이 갱신되도록 broadcast.
    entityBus.emit({ type: 'like', entity: 'asset', id: args.assetId, liked: next });
    return 'ok';
  } catch (e) {
    console.warn(`${TAG} like failed id=${args.assetId}`, e);
    args.applyRollback(args.wasLiked);
    alertActionFailed('좋아요 실패', e);
    return 'failed';
  }
}
