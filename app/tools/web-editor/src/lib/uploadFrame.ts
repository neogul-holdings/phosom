// 프레임 업로드 오케스트레이션.
//
// 흐름:
//   1) drawImage / takeCamera 의 blob: source 를 S3 에 업로드 (resize 적용)
//   2) 썸네일 Blob 도 동일 흐름으로 업로드
//   3) operations 배열을 deep-clone 하면서 source 를 CloudFront URL 로 치환
//   4) recipeJson 직렬화 + 백엔드 POST /frames

import {
  filesApi,
  framesApi,
  uploadToPresignedUrl,
  type FrameCreateResponse,
  type PublicStatus,
} from './api';
import {
  type DrawImageOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
} from './operations';
import { resizeBlobForOp } from './resizeAsset';

export type AssetEntry = { archivePath: string; blob: Blob };

export type UploadFrameInput = {
  preset: Preset;
  /** blob: URL → 원본 blob 매핑 (App.tsx 의 assets state 와 동일 구조). */
  assetsByBlobUrl: Map<string, AssetEntry>;
  thumbnail: Blob;
  meta: {
    title: string;
    description?: string;
    isPublic: PublicStatus;
    categoryIds?: number[];
    price?: number;
  };
  accessToken: string;
  onProgress?: (info: ProgressInfo) => void;
};

export type ProgressInfo =
  | { phase: 'assets'; current: number; total: number }
  | { phase: 'thumbnail' }
  | { phase: 'frame' };

function contentTypeForBlob(blob: Blob, fallback = 'image/png'): string {
  return blob.type || fallback;
}

/**
 * drawImage/takeCamera 의 source 가 blob: URL 인 op 만 추출.
 * - assets Map 에 매칭되는 entry 가 있어야 업로드 대상.
 */
function collectBlobOps(
  preset: Preset,
  assets: Map<string, AssetEntry>,
): Array<{ op: DrawImageOp | TakeCameraOp; entry: AssetEntry }> {
  const out: Array<{ op: DrawImageOp | TakeCameraOp; entry: AssetEntry }> = [];
  for (const op of preset.operations) {
    if (op.op !== 'drawImage' && op.op !== 'takeCamera') continue;
    const src = (op as DrawImageOp | TakeCameraOp).source;
    if (!src || !src.startsWith('blob:')) continue;
    const entry = assets.get(src);
    if (!entry) continue;
    out.push({ op: op as DrawImageOp | TakeCameraOp, entry });
  }
  return out;
}

/** blob: source 를 cloudfrontUrl 로 치환한 operations 배열. */
function rewriteOperations(
  ops: readonly Operation[],
  blobUrlToCdnUrl: Map<string, string>,
): Operation[] {
  return ops.map((op) => {
    if (op.op !== 'drawImage' && op.op !== 'takeCamera') return op;
    const src = (op as DrawImageOp | TakeCameraOp).source;
    if (!src) return op;
    const replaced = blobUrlToCdnUrl.get(src);
    if (!replaced) return op;
    return { ...op, source: replaced } as Operation;
  });
}

export async function uploadFrame(
  input: UploadFrameInput,
): Promise<FrameCreateResponse> {
  const { preset, assetsByBlobUrl, thumbnail, meta, accessToken, onProgress } =
    input;

  const blobOps = collectBlobOps(preset, assetsByBlobUrl);
  const blobUrlToCdnUrl = new Map<string, string>();

  // ── 1) 에셋 업로드 ─────────────────────────────────────────────────────
  for (let i = 0; i < blobOps.length; i++) {
    onProgress?.({ phase: 'assets', current: i, total: blobOps.length });
    const { op, entry } = blobOps[i];
    const resized = await resizeBlobForOp(entry.blob, op);
    const contentType = resized.blob.type || contentTypeForBlob(entry.blob);
    const presigned = await filesApi.getPresignedUrl(
      accessToken,
      'FRAMES',
      contentType,
    );
    await uploadToPresignedUrl(presigned.presignedUrl, resized.blob, contentType);
    const src = (op as DrawImageOp | TakeCameraOp).source!;
    blobUrlToCdnUrl.set(src, presigned.fileUrl);
  }
  onProgress?.({ phase: 'assets', current: blobOps.length, total: blobOps.length });

  // ── 2) 썸네일 업로드 ───────────────────────────────────────────────────
  onProgress?.({ phase: 'thumbnail' });
  const thumbContentType = contentTypeForBlob(thumbnail, 'image/png');
  const thumbPresigned = await filesApi.getPresignedUrl(
    accessToken,
    'FRAMES',
    thumbContentType,
  );
  await uploadToPresignedUrl(thumbPresigned.presignedUrl, thumbnail, thumbContentType);

  // ── 3) recipeJson 재작성 ───────────────────────────────────────────────
  const rewrittenOps = rewriteOperations(preset.operations, blobUrlToCdnUrl);
  const recipePreset: Preset = {
    meta: {
      ...preset.meta,
      thumbnail: thumbPresigned.fileUrl,
      updatedAt: Date.now(),
    },
    operations: rewrittenOps,
  };
  const recipeJson = JSON.stringify(recipePreset);

  // ── 4) 프레임 등록 ─────────────────────────────────────────────────────
  onProgress?.({ phase: 'frame' });
  return framesApi.create(accessToken, {
    title: meta.title,
    description: meta.description,
    imageUrl: thumbPresigned.fileUrl,
    recipeJson,
    price: meta.price,
    isPublic: meta.isPublic,
    categoryIds: meta.categoryIds,
  });
}
