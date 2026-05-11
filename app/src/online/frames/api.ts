// Typed wrappers over the main-server frame endpoints. This module owns
// the endpoint call shape — the network boundary (DTO types + DTO→Frame
// adapters) lives in ./dto.ts, and the public client-facing types live
// in ./types.ts (re-exported below so `import { Frame, ... } from '@/online'`
// call sites keep compiling unchanged).
//
// Phase 2A scope: read-only listing/detail + like POST/DELETE + create.
// Phase 2B placeholders (requestUploadUrls, recordDownload) live in
// ./legacy.ts so removing them later is a single-file delete.

import { request } from '../http/client';
import {
  adaptFrameDetail,
  adaptListing,
  asVisibility,
  type ServerFrameCreateResponse,
  type ServerFrameDetail,
  type ServerFrameSummary,
  type ServerPage,
  type ServerSlice,
} from './dto';
import type {
  CreateFrameInput,
  Frame,
  FramePage,
  FrameSort,
  UpdateFrameInput,
} from './types';

export * from './types';

const TAG = '[phosom:frames]';

/**
 * Build a `?page=&size=&...` query suffix shared by every paged
 * listing endpoint. `extra` lets endpoint-specific params (keyword,
 * tag name, …) ride along; entries with an empty string value are
 * skipped so callers don't have to special-case "tag is undefined".
 * Returns "" when no parameters are present so callers always get a
 * suffix safe to concatenate to the path.
 */
function pageQuery(
  p: { page?: number; size?: number },
  extra: Record<string, string | undefined> = {},
): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== '') qs.set(k, v);
  }
  if (p.page !== undefined) qs.set('page', String(p.page));
  if (p.size !== undefined) qs.set('size', String(p.size));
  const s = qs.toString();
  return s ? `?${s}` : '';
}

// ─── Listings ───────────────────────────────────────────────────

export async function listFrames(
  params: { page?: number; size?: number; sort?: FrameSort } = {},
): Promise<FramePage> {
  // The main server uses Spring's `sort=field,direction` syntax. The
  // existing `popular`/`downloaded` sort keys aren't backed by indexes
  // on the new server yet, so we fall through to the default
  // (createdAt DESC, id) for now. BE follow-up will re-introduce them.
  const path = `/api/v1/frames${pageQuery(params)}`;
  console.log(`${TAG} listFrames page=${params.page ?? 0} size=${params.size ?? '?'}`);
  const res = await request<ServerSlice<ServerFrameSummary>>(path);
  return adaptListing(res);
}

/** Frames uploaded by the signed-in user. 401 if anonymous. */
export async function listMyFrames(
  params: { page?: number; size?: number } = {},
): Promise<FramePage> {
  const path = `/api/v1/users/me/frames${pageQuery(params)}`;
  console.log(`${TAG} listMyFrames page=${params.page ?? 0}`);
  const res = await request<ServerPage<ServerFrameSummary>>(path, { requireAuth: true });
  return adaptListing(res);
}

/** Frames the signed-in user has liked. 401 if anonymous. Mirrors
   GET /api/v1/users/me/likes/frames — the server filters to PUBLIC
   frames so a like on a frame that later goes PRIVATE won't appear
   here. */
export async function listMyLikedFrames(
  params: { page?: number; size?: number } = {},
): Promise<FramePage> {
  const path = `/api/v1/users/me/likes/frames${pageQuery(params)}`;
  console.log(`${TAG} listMyLikedFrames page=${params.page ?? 0}`);
  const res = await request<ServerPage<ServerFrameSummary>>(path, { requireAuth: true });
  return adaptListing(res);
}

/** Keyword search. Backend rejects an empty/blank keyword with 400, so
   the call site should withhold the request until the user has typed
   something — we don't proactively throw. Optional `tag` further
   constrains by category name. */
export async function searchFrames(
  params: { keyword: string; tag?: string; page?: number; size?: number },
): Promise<FramePage> {
  const path = `/api/v1/frames/search${pageQuery(params, {
    keyword: params.keyword,
    tag: params.tag,
  })}`;
  console.log(
    `${TAG} searchFrames keyword="${params.keyword}" tag=${params.tag ?? '-'} page=${params.page ?? 0}`,
  );
  const res = await request<ServerSlice<ServerFrameSummary>>(path);
  return adaptListing(res);
}

/** Tag-name based listing. Server expects an exact category name. */
export async function listFramesByTag(
  params: { name: string; page?: number; size?: number },
): Promise<FramePage> {
  const path = `/api/v1/frames/tags${pageQuery(params, { name: params.name })}`;
  console.log(`${TAG} listFramesByTag name="${params.name}" page=${params.page ?? 0}`);
  const res = await request<ServerSlice<ServerFrameSummary>>(path);
  return adaptListing(res);
}

/** Detail fetch by shareId UUID (= Frame.id). */
export async function getFrame(id: string): Promise<Frame> {
  console.log(`${TAG} getFrame shareId=${id}`);
  const res = await request<ServerFrameDetail>(
    `/api/v1/frames/${encodeURIComponent(id)}`,
  );
  return adaptFrameDetail(res);
}

// ─── Likes ──────────────────────────────────────────────────────

/** Add a like. Server returns success-only; the new like state is
   maintained optimistically on the client. */
export async function likeFrame(serverId: string): Promise<void> {
  console.log(`${TAG} likeFrame serverId=${serverId}`);
  await request<void>(
    `/api/v1/frames/${encodeURIComponent(serverId)}/likes`,
    { method: 'POST', requireAuth: true },
  );
}

export async function unlikeFrame(serverId: string): Promise<void> {
  console.log(`${TAG} unlikeFrame serverId=${serverId}`);
  await request<void>(
    `/api/v1/frames/${encodeURIComponent(serverId)}/likes`,
    { method: 'DELETE', requireAuth: true },
  );
}

// ─── Update / delete ────────────────────────────────────────────

export async function updateFrame(serverId: string, patch: UpdateFrameInput): Promise<void> {
  console.log(
    `${TAG} updateFrame serverId=${serverId} fields=${Object.keys(patch)
      .filter((k) => (patch as Record<string, unknown>)[k] !== undefined)
      .join(',')}`,
  );
  await request<void>(`/api/v1/frames/${encodeURIComponent(serverId)}`, {
    method: 'PATCH',
    body: {
      title: patch.name,
      description: patch.description,
      isPublic: patch.isPublic,
    },
    requireAuth: true,
  });
}

export async function deleteFrame(serverId: string): Promise<void> {
  console.log(`${TAG} deleteFrame serverId=${serverId}`);
  await request<void>(`/api/v1/frames/${encodeURIComponent(serverId)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}

// ─── Create ─────────────────────────────────────────────────────

export async function createFrame(input: CreateFrameInput): Promise<Frame> {
  console.log(`${TAG} createFrame title=${input.title} isPublic=${input.isPublic}`);
  const body = {
    title: input.title,
    description: input.description,
    imageUrl: input.imageUrl,
    recipeJson: input.recipeJson,
    isPublic: input.isPublic,
    price: input.price ?? 0,
    categoryIds: input.categoryIds ?? [],
  };
  const res = await request<ServerFrameCreateResponse>('/api/v1/frames', {
    method: 'POST',
    body,
    requireAuth: true,
  });
  // The create response is intentionally lean — title + visibility +
  // ids — so the client gets back the bare minimum it needs to route
  // to the new detail page. Other fields (description, recipeJson,
  // creator, …) come back via the subsequent getFrame() if any screen
  // wants them.
  return {
    id: res.shareId,
    serverId: String(res.id),
    name: res.title,
    description: input.description ?? null,
    width: 1, // Detail fetch fills these in; Phase 2B leaves recipeJson parsing for later.
    height: 1,
    thumbnailUrl: input.imageUrl,
    likeCount: 0,
    downloadCount: 0,
    owner: { id: '', name: '', avatarUrl: null }, // Filled by detail fetch.
    createdAt: res.createdAt,
    likedByMe: false,
    isPublic: asVisibility(res.isPublic),
  };
}

// PUTs to the presigned URLs happen in ./upload.ts via expo-file-system's
// uploadAsync — RN's fetch() rejects file:// URIs in release builds, so
// Blob-based uploads don't work on-device.
