// Phase 2B placeholders — kept around so call sites compile and fail
// with a readable runtime error instead of a confusing 404 against
// the retired test-server URL. The replacements:
//
//   - requestUploadUrls → `/api/v1/files/presigned-url?prefix=FRAMES`
//     pair issued via `getPresignedUrl()` in ../files
//   - recordDownload → recipeJson-driven multi-asset GET flow (the
//     download counter itself is retired)
//
// Keep this module import-free of ./api so deleting it during the
// next migration is a single-file change.

import type { DownloadResponse, UploadUrls } from './types';

const PHASE_2B_PENDING = '이 기능은 메인 서버 마이그레이션 다음 단계에서 활성화돼요.';

/** @deprecated Phase 2B will replace this with `/api/v1/files/presigned-url`. */
export function requestUploadUrls(): Promise<UploadUrls> {
  return Promise.reject(new Error(PHASE_2B_PENDING));
}

/** @deprecated Phase 2B will replace this with a recipeJson-driven
   multi-asset GET flow; the download counter itself is retired. */
export function recordDownload(_id: string): Promise<DownloadResponse> {
  return Promise.reject(new Error(PHASE_2B_PENDING));
}
