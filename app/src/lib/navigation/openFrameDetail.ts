// frame-detail 화면 진입을 위한 공통 라우터 헬퍼.
//
// frame-detail은 routing param이 6개에 달하고(presetId, liked,
// promptUpload, autoUpload, visibility, categoryIds) 모두 string으로
// 직렬화된 후 detail 측이 다시 파싱한다. 진입처가 home/explore/mypage/
// frame-register/useEditorSave/useFrameDetailUpload/frames/[id] 등 7곳
// 가까이라 같은 파람 빌드 로직이 인라인으로 반복돼 왔다 — 새 파람을
// 추가할 때마다 빠뜨리기 쉬운 표면.
//
// 이 헬퍼가 단일 진입점이 되어 향후 detail의 라우팅 컨벤션 변경 시
// 한 곳만 수정하면 되도록 한다.

import { router, type Href } from 'expo-router';

const TAG = '[phosom:nav]';

export type OpenFrameDetailOptions = {
  /** Required. shareId UUID (server frames) or local preset id. */
  presetId: string;
  /**
   * Listing's likedByMe seed. The detail endpoint doesn't carry isLiked
   * so this lets the header heart render in the correct fill on first
   * paint when the navigator already knew. Omit (undefined) when
   * unknown — heart will start outlined and reconcile on first toggle.
   */
  likedByMe?: boolean | null;
  /**
   * Set to "1" by frame-register to skip the "지금 게시 / 나중에" dialog
   * and run upload immediately with the visibility intent below.
   */
  autoUpload?: boolean;
  /** PUBLIC / LINK_ONLY / PRIVATE — sent only when autoUpload is true. */
  visibility?: string;
  /** Numeric category ids; serialized as comma-separated string. */
  categoryIds?: number[];
  /**
   * Set to "1" by editor save to surface the "온라인에 게시할까요?"
   * dialog after a save in edit mode. Mutually exclusive with autoUpload.
   */
  promptUpload?: boolean;
  /** Use replace instead of push (returns user to a fresh detail screen
      from edit/upload paths so the back stack doesn't accumulate
      intermediate screens). */
  replace?: boolean;
};

function buildParams(opts: OpenFrameDetailOptions): Record<string, string> {
  const params: Record<string, string> = { presetId: opts.presetId };
  if (opts.likedByMe === true || opts.likedByMe === false) {
    params.liked = opts.likedByMe ? '1' : '0';
  }
  if (opts.autoUpload) {
    params.autoUpload = '1';
    if (opts.visibility) params.visibility = opts.visibility;
    if (opts.categoryIds && opts.categoryIds.length > 0) {
      params.categoryIds = opts.categoryIds.join(',');
    }
  }
  if (opts.promptUpload) params.promptUpload = '1';
  return params;
}

/** Navigate to the frame-detail screen. Logs the destination + non-default
 *  flags so adb logcat traces show *why* a particular detail screen was
 *  opened (auto-upload? from a listing? deep-link?). */
export function openFrameDetail(opts: OpenFrameDetailOptions): void {
  const params = buildParams(opts);
  const flags = Object.keys(params).filter((k) => k !== 'presetId').sort();
  console.log(
    `${TAG} openFrameDetail id=${opts.presetId}` +
      (flags.length > 0 ? ` flags=${flags.join(',')}` : '') +
      (opts.replace ? ' (replace)' : ''),
  );
  const href: Href = { pathname: '/frame-detail', params };
  if (opts.replace) router.replace(href);
  else router.push(href);
}
