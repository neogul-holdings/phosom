// Typed wrappers over the /api/frames endpoints. Mirrors server DTOs in
// server/src/main/java/in/ouor/phosom/api/dto/FrameDtos.java — keep the
// two in lockstep. Uploads are a three-step dance (request URLs → PUT
// bytes to R2 → finalize) that the helpers here hide from callers.

import { request } from './client';

export type OwnerRef = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export type Frame = {
  id: string;
  name: string;
  description: string | null;
  width: number;
  height: number;
  thumbnailUrl: string;
  likeCount: number;
  downloadCount: number;
  owner: OwnerRef;
  createdAt: string;
  /** null when the viewer is anonymous; otherwise whether they liked it. */
  likedByMe: boolean | null;
};

export type FramePage = {
  items: Frame[];
  totalElements: number;
  page: number;
  size: number;
};

export type FrameSort = 'newest' | 'popular' | 'downloaded';

export function listFrames(params: { page?: number; size?: number; sort?: FrameSort } = {}): Promise<FramePage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  if (params.sort) qs.set('sort', params.sort);
  const suffix = qs.toString();
  return request<FramePage>(`/api/frames${suffix ? `?${suffix}` : ''}`);
}

/** Frames uploaded by the signed-in user. 401 if anonymous. */
export function listMyFrames(params: { page?: number; size?: number } = {}): Promise<FramePage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  const suffix = qs.toString();
  return request<FramePage>(`/api/frames/mine${suffix ? `?${suffix}` : ''}`, {
    requireAuth: true,
  });
}

export function getFeaturedFrame(): Promise<Frame | null> {
  // 204 comes back as undefined from request<T>. Normalize to null for callers.
  return request<Frame | undefined>('/api/frames/featured').then((f) => f ?? null);
}

export function getFrame(id: string): Promise<Frame> {
  return request<Frame>(`/api/frames/${id}`);
}

export type UploadUrls = {
  pendingId: string;
  presetPutUrl: string;
  thumbnailPutUrl: string;
  expiresInSeconds: number;
};

export function requestUploadUrls(): Promise<UploadUrls> {
  return request<UploadUrls>('/api/frames/upload-urls', { method: 'POST', requireAuth: true });
}

export type CreateFrameInput = {
  pendingId: string;
  name: string;
  description?: string;
  width: number;
  height: number;
};

export function createFrame(input: CreateFrameInput): Promise<Frame> {
  return request<Frame>('/api/frames', {
    method: 'POST',
    body: { description: '', ...input },
    requireAuth: true,
  });
}

export function updateFrame(id: string, patch: { name: string; description?: string }): Promise<Frame> {
  return request<Frame>(`/api/frames/${id}`, {
    method: 'PATCH',
    body: { description: '', ...patch },
    requireAuth: true,
  });
}

export function deleteFrame(id: string): Promise<void> {
  return request<void>(`/api/frames/${id}`, { method: 'DELETE', requireAuth: true });
}

export type LikeResponse = { liked: boolean; likeCount: number };

export function toggleLike(id: string): Promise<LikeResponse> {
  return request<LikeResponse>(`/api/frames/${id}/like`, { method: 'POST', requireAuth: true });
}

export type DownloadResponse = { presetUrl: string; expiresInSeconds: number; downloadCount: number };

/** Public endpoint — works signed-in or out. When signed in we attach the token so the download is attributed. */
export function recordDownload(id: string): Promise<DownloadResponse> {
  return request<DownloadResponse>(`/api/frames/${id}/download`, { method: 'POST' });
}

/**
 * Upload the two required blobs to their presigned PUT URLs. The server
 * will verify both exist when we finalize with createFrame().
 */
export async function uploadFrameAssets(
  urls: UploadUrls,
  preset: Blob,
  thumbnail: Blob,
): Promise<void> {
  const [presetRes, thumbRes] = await Promise.all([
    fetch(urls.presetPutUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: preset,
    }),
    fetch(urls.thumbnailPutUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: thumbnail,
    }),
  ]);
  if (!presetRes.ok) throw new Error(`Preset upload failed: ${presetRes.status}`);
  if (!thumbRes.ok) throw new Error(`Thumbnail upload failed: ${thumbRes.status}`);
}
