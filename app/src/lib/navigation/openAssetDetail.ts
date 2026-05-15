// asset-detail 화면 진입을 위한 공통 라우터 헬퍼. openFrameDetail의
// 자매 헬퍼로, 시작 시점에는 진입처가 두 곳뿐(탐색 grid card, 마이
// 페이지 stickers 탭 grid)이라 인라인으로 처리해도 됐지만 라우팅
// 컨벤션 변경 시 단일 진입점이 되도록 미리 분리해 둔다.
//
// frame-detail 대비 단순: param은 id 하나, 옵셔널 likedByMe seed만.

import { router, type Href } from 'expo-router';

const TAG = '[phosom:nav]';

export type OpenAssetDetailOptions = {
  /** Required. Server asset Long PK as string. */
  assetId: string;
  /**
   * Listing's likedByMe seed. /assets/{id} detail endpoint doesn't
   * carry isLiked so this lets the heart render in the correct fill on
   * first paint when the navigator already knew. Omit (undefined) when
   * unknown — heart starts outlined and reconciles on first toggle.
   */
  likedByMe?: boolean | null;
  /** Use replace instead of push. */
  replace?: boolean;
};

function buildParams(opts: OpenAssetDetailOptions): Record<string, string> {
  const params: Record<string, string> = { assetId: opts.assetId };
  if (opts.likedByMe === true || opts.likedByMe === false) {
    params.liked = opts.likedByMe ? '1' : '0';
  }
  return params;
}

/** Navigate to the asset-detail screen. Logs the destination + non-default
 *  flags so adb logcat traces show *why* and *from where* a particular
 *  detail screen was opened. */
export function openAssetDetail(opts: OpenAssetDetailOptions): void {
  const params = buildParams(opts);
  const flags = Object.keys(params).filter((k) => k !== 'assetId').sort();
  console.log(
    `${TAG} openAssetDetail id=${opts.assetId}` +
      (flags.length > 0 ? ` flags=${flags.join(',')}` : '') +
      (opts.replace ? ' (replace)' : ''),
  );
  const href: Href = { pathname: '/asset-detail', params };
  if (opts.replace) router.replace(href);
  else router.push(href);
}
