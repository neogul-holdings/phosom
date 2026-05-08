// Typed wrappers over the main-server frame endpoints. The backend's
// FrameResponse / FrameDetailResponse / Slice / Page shapes don't quite
// match the existing call-site Frame, so this module owns the network
// boundary: server DTOs come in, client `Frame` goes out (see adaptFrame*).
//
// Identifier story:
//   - `Frame.id`       = server's shareId (UUID). The "public" handle —
//     used for navigation, share links, and `/api/v1/frames/{shareId}`
//     detail fetches.
//   - `Frame.serverId` = server's Long PK (stringified). Used for
//     ID-based endpoints that take {id}: like/unlike, update, delete.
//
// Phase 2A scope: read-only listing/detail + like POST/DELETE. Upload,
// download, and create flows remain stubbed and will be re-introduced
// alongside the translation layer in Phase 2B.

import { request } from '../http/client';

const TAG = '[phosom:frames]';

export type OwnerRef = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export type Frame = {
  /** Public identifier — server's shareId UUID. Use for navigation,
      detail fetches, and external share links. */
  id: string;
  /** Internal Long PK (stringified). Use for ID-based endpoints
      (like/unlike, update, delete). */
  serverId: string;
  name: string;
  description: string | null;
  width: number;
  height: number;
  thumbnailUrl: string;
  /** Currently always 0 — the main server doesn't expose this in the
      list/detail responses yet. The screen uses optimistic ±1 deltas
      after like/unlike. */
  likeCount: number;
  /** Deprecated. Always 0 — the download metric was retired during the
      main-server migration. */
  downloadCount: number;
  owner: OwnerRef;
  createdAt: string;
  /** null when the viewer is anonymous OR when the server omitted this
      field (the detail endpoint currently does). */
  likedByMe: boolean | null;
  /** Visibility. Owner-only edit; non-owners always see this as the
      server reported it. Listing endpoints only return PUBLIC frames so
      this field on summary-derived Frames is always 'PUBLIC'. */
  isPublic: FrameVisibility;
};

export type FramePage = {
  items: Frame[];
  page: number;
  size: number;
  hasMore: boolean;
};

export type FrameSort = 'newest' | 'popular' | 'downloaded';

// ─── Server DTOs (mirrors backend) ──────────────────────────────

// backend/.../FrameResponse.java — list endpoints
type ServerFrameSummary = {
  id: number;
  creatorId: number;
  creatorNickname: string;
  title: string;
  imageUrl: string;
  isPublic: string;
  shareId: string;
  price: number | null;
  isLiked: boolean;
};

// backend/.../FrameDetailResponse.java — detail endpoint
type ServerFrameDetail = {
  id: number;
  shareId: string;
  title: string;
  description: string | null;
  imageUrl: string;
  recipeJson: string;
  price: number | null;
  isPublic: string;
  createdAt: string;
  creator: {
    id: number;
    nickname: string;
    profileImageUrl: string | null;
  };
  categories: string[];
};

// Spring Slice<T> — used by /api/v1/frames listing
type ServerSlice<T> = {
  content: T[];
  hasNext: boolean;
  number: number;
  size: number;
};

// Spring Page<T> — used by /api/v1/users/me/frames
type ServerPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
};

function asVisibility(value: string | undefined | null): FrameVisibility {
  if (value === 'LINK_ONLY' || value === 'PRIVATE') return value;
  return 'PUBLIC';
}

function adaptFrameSummary(s: ServerFrameSummary): Frame {
  return {
    id: s.shareId,
    serverId: String(s.id),
    name: s.title,
    description: null,
    // Width/height aren't carried in the summary response; the detail
    // endpoint surfaces recipeJson which createCanvas op encodes them.
    // Phase 2B will parse and store these. Until then, 1×1 keeps the
    // aspect-ratio math from dividing by zero.
    width: 1,
    height: 1,
    thumbnailUrl: s.imageUrl,
    likeCount: 0,
    downloadCount: 0,
    owner: {
      id: String(s.creatorId),
      name: s.creatorNickname,
      avatarUrl: null,
    },
    createdAt: '',
    likedByMe: s.isLiked,
    isPublic: asVisibility(s.isPublic),
  };
}

function adaptFrameDetail(d: ServerFrameDetail): Frame {
  return {
    id: d.shareId,
    serverId: String(d.id),
    name: d.title,
    description: d.description,
    // TODO Phase 2B: parse from recipeJson createCanvas op once the
    // translation layer lands.
    width: 1,
    height: 1,
    thumbnailUrl: d.imageUrl,
    likeCount: 0,
    downloadCount: 0,
    owner: {
      id: String(d.creator.id),
      name: d.creator.nickname,
      avatarUrl: d.creator.profileImageUrl,
    },
    createdAt: d.createdAt,
    // Detail response doesn't include isLiked yet — call sites that need
    // it should preserve the value from the listing response.
    likedByMe: null,
    isPublic: asVisibility(d.isPublic),
  };
}

function adaptListing(
  res: ServerSlice<ServerFrameSummary> | ServerPage<ServerFrameSummary>,
): FramePage {
  return {
    items: res.content.map(adaptFrameSummary),
    page: res.number,
    size: res.size,
    hasMore: 'hasNext' in res ? res.hasNext : !res.last,
  };
}

// ─── Listings ───────────────────────────────────────────────────

export async function listFrames(
  params: { page?: number; size?: number; sort?: FrameSort } = {},
): Promise<FramePage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  // The main server uses Spring's `sort=field,direction` syntax. The
  // existing `popular`/`downloaded` sort keys aren't backed by indexes
  // on the new server yet, so we fall through to the default
  // (createdAt DESC, id) for now. BE follow-up will re-introduce them.
  const suffix = qs.toString();
  const path = `/api/v1/frames${suffix ? `?${suffix}` : ''}`;
  console.log(`${TAG} listFrames page=${params.page ?? 0} size=${params.size ?? '?'}`);
  const res = await request<ServerSlice<ServerFrameSummary>>(path);
  return adaptListing(res);
}

/** Frames uploaded by the signed-in user. 401 if anonymous. */
export async function listMyFrames(
  params: { page?: number; size?: number } = {},
): Promise<FramePage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  const suffix = qs.toString();
  const path = `/api/v1/users/me/frames${suffix ? `?${suffix}` : ''}`;
  console.log(`${TAG} listMyFrames page=${params.page ?? 0}`);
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
  const qs = new URLSearchParams();
  qs.set('keyword', params.keyword);
  if (params.tag) qs.set('tag', params.tag);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  console.log(
    `${TAG} searchFrames keyword="${params.keyword}" tag=${params.tag ?? '-'} page=${params.page ?? 0}`,
  );
  const res = await request<ServerSlice<ServerFrameSummary>>(
    `/api/v1/frames/search?${qs.toString()}`,
  );
  return adaptListing(res);
}

/** Tag-name based listing. Server expects an exact category name. */
export async function listFramesByTag(
  params: { name: string; page?: number; size?: number },
): Promise<FramePage> {
  const qs = new URLSearchParams();
  qs.set('name', params.name);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  console.log(`${TAG} listFramesByTag name="${params.name}" page=${params.page ?? 0}`);
  const res = await request<ServerSlice<ServerFrameSummary>>(
    `/api/v1/frames/tags?${qs.toString()}`,
  );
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

/** Frame visibility. Mirrors the backend's PublicStatus enum. */
export type FrameVisibility = 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';

export type UpdateFrameInput = {
  name?: string;
  description?: string;
  isPublic?: FrameVisibility;
};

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

// ─── Phase 2B placeholders ──────────────────────────────────────
//
// Upload, download, and the legacy presigned-URL pair will be rebuilt
// around `/api/v1/files/presigned-url?prefix=FRAMES` and a translation
// layer (recipeJson ↔ local asset hashes) in the next migration MR.
// Until then these stubs keep call sites compiling and produce a
// readable runtime error instead of a confusing 404 against the test
// server URL.

const PHASE_2B_PENDING = '이 기능은 메인 서버 마이그레이션 다음 단계에서 활성화돼요.';

export type UploadUrls = {
  pendingId: string;
  presetPutUrl: string;
  thumbnailPutUrl: string;
  expiresInSeconds: number;
};

/** @deprecated Phase 2B will replace this with `/api/v1/files/presigned-url`. */
export function requestUploadUrls(): Promise<UploadUrls> {
  return Promise.reject(new Error(PHASE_2B_PENDING));
}

export type CreateFrameInput = {
  /** Display title shown to other users. */
  title: string;
  description?: string;
  /** CloudFront URL of the thumbnail image, returned by the
      `getPresignedUrl(FRAMES, image/...)` flow after a PUT. */
  imageUrl: string;
  /** Stringified Preset whose op.source values point at fileUrls — see
      translate.ts for the assets/<hash> → fileUrl rewrite. */
  recipeJson: string;
  /** Visibility. Defaults to PUBLIC at the call site. */
  isPublic: FrameVisibility;
  /** Optional. Reserved for marketplace pricing — pass 0 (or omit) for
      free frames. */
  price?: number;
  /** Optional. Server-defined category ids; empty list when none. */
  categoryIds?: number[];
};

// backend/.../FrameCreateResponse.java — server's create-time DTO. We
// adapt this to a (mostly empty) client Frame so the upload caller can
// route to the new detail screen by shareId without an extra GET.
type ServerFrameCreateResponse = {
  id: number;
  shareId: string;
  title: string;
  isPublic: string;
  createdAt: string;
};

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

export type DownloadResponse = {
  presetUrl: string;
  expiresInSeconds: number;
  downloadCount: number;
};

/** @deprecated Phase 2B will replace this with a recipeJson-driven
   multi-asset GET flow; the download counter itself is retired. */
export function recordDownload(_id: string): Promise<DownloadResponse> {
  return Promise.reject(new Error(PHASE_2B_PENDING));
}

// PUTs to the presigned URLs happen in ./upload.ts via expo-file-system's
// uploadAsync — RN's fetch() rejects file:// URIs in release builds, so
// Blob-based uploads don't work on-device.
