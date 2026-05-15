// Typed wrappers over the main-server asset endpoints. Mirrors the
// pattern in frames/api.ts: server DTOs come in, client `AssetItem`
// goes out. The asset domain on the backend currently powers the
// editor's sticker rail — anything browseable from the canvas comes
// through these calls.
//
// Identifier story: assets use a single Long PK (`id`) — there is no
// shareId equivalent. The CDN URL on `imageUrl` is what the client
// downloads and ingests into the local AssetStore.

import { request } from '../http/client';

const TAG = '[phosom:assets]';

/** Mirrors backend PublicStatus. The asset domain only uses two of the
   three values today (PUBLIC / PRIVATE); LINK_ONLY is reserved for
   frames. */
export type AssetVisibility = 'PUBLIC' | 'PRIVATE';

export type AssetCreator = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
};

export type AssetCategory = {
  id: string;
  name: string;
};

/** Listing-shape asset. Carries just enough to render a grid tile and
   trigger a download. Detail fetches return AssetDetail. */
export type AssetItem = {
  /** Server PK as a string. Used for /assets/{id} detail/like/delete. */
  id: string;
  title: string;
  imageUrl: string;
  isPublic: AssetVisibility;
  creator: {
    id: string;
    nickname: string;
  };
  likedByMe: boolean;
};

export type AssetDetail = AssetItem & {
  description: string | null;
  createdAt: string;
  creator: AssetCreator;
  categories: AssetCategory[];
};

export type AssetPage = {
  items: AssetItem[];
  page: number;
  size: number;
  hasMore: boolean;
};

// ─── Server DTOs (mirror backend) ───────────────────────────────

// AssetResponse.java — listing endpoints
type ServerAssetSummary = {
  id: number;
  creatorId: number;
  creatorNickname: string;
  title: string;
  imageUrl: string;
  isPublic: string;
  isLiked: boolean;
};

// AssetDetailResponse.java — detail endpoint
type ServerAssetDetail = {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string;
  isPublic: string;
  createdAt: string;
  creator: {
    id: number;
    nickname: string;
    profileImageUrl: string | null;
  };
  categories: { id: number; name: string }[];
};

/**
 * Spring Data `Slice<T>` 직렬화. Jackson 기본 설정에서 `isLast()`는
 * 표준 boolean getter라 `"last"` 필드로 노출되지만 `hasNext()`는
 * has-prefix라 노출되지 않는 환경이 있다 — `frames/dto.ts`의 adaptListing
 * 가 같은 이유로 'hasNext' in res ? res.hasNext : !res.last 패턴을 이미
 * 쓰고 있다. 둘 다 optional로 받아 어느 쪽이 와도 처리.
 */
type ServerSlice<T> = {
  content: T[];
  hasNext?: boolean;
  last?: boolean;
  number: number;
  size: number;
};

// Spring Page<T> — used by /api/v1/users/me/assets
type ServerPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
};

function asVisibility(value: string | undefined | null): AssetVisibility {
  return value === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
}

function adaptAssetSummary(s: ServerAssetSummary): AssetItem {
  return {
    id: String(s.id),
    title: s.title,
    imageUrl: s.imageUrl,
    isPublic: asVisibility(s.isPublic),
    creator: {
      id: String(s.creatorId),
      nickname: s.creatorNickname,
    },
    likedByMe: s.isLiked,
  };
}

function adaptAssetDetail(d: ServerAssetDetail): AssetDetail {
  return {
    id: String(d.id),
    title: d.title,
    description: d.description,
    imageUrl: d.imageUrl,
    isPublic: asVisibility(typeof d.isPublic === 'string' ? d.isPublic : null),
    createdAt: d.createdAt,
    creator: {
      id: String(d.creator.id),
      nickname: d.creator.nickname,
      avatarUrl: d.creator.profileImageUrl,
    },
    categories: d.categories.map((c) => ({ id: String(c.id), name: c.name })),
    // Detail endpoint doesn't echo the like flag — the rail only ever
    // arrives here from a list tile, so the call site (when it cares)
    // should preserve the listing's value rather than re-deriving from
    // the detail. Default to false so the field is well-typed.
    likedByMe: false,
  };
}

function adaptSlice(res: ServerSlice<ServerAssetSummary>): AssetPage {
  // hasNext가 응답에 실리지 않는 경우(Spring Slice의 기본 Jackson
  // 직렬화) `last`로 폴백한다. frames/dto.ts:adaptListing와 같은 패턴.
  // 둘 다 없으면 더 이상 페이지가 없다고 보수적으로 가정해 무한루프를
  // 막는다(hasMore=false).
  const hasMore =
    typeof res.hasNext === 'boolean'
      ? res.hasNext
      : typeof res.last === 'boolean'
      ? !res.last
      : false;
  return {
    items: res.content.map(adaptAssetSummary),
    page: res.number,
    size: res.size,
    hasMore,
  };
}

// ─── Listings ───────────────────────────────────────────────────

export async function listAssets(
  params: { page?: number; size?: number; sort?: string } = {},
): Promise<AssetPage> {
  // Spring's `sort=field,direction` syntax. The home redesign uses
  // `likeCount,desc` for the popular-assets carousel; default is the
  // server's natural ordering (createdAt DESC + id).
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  if (params.sort) qs.set('sort', params.sort);
  const suffix = qs.toString();
  const path = `/api/v1/assets${suffix ? `?${suffix}` : ''}`;
  console.log(
    `${TAG} listAssets page=${params.page ?? 0} size=${params.size ?? '?'}` +
      (params.sort ? ` sort=${params.sort}` : ''),
  );
  const res = await request<ServerSlice<ServerAssetSummary>>(path);
  return adaptSlice(res);
}

/** Keyword search. Backend rejects an empty/blank keyword with 400, so
   the call site should withhold the request until the user has typed
   something — we don't proactively throw. */
export async function searchAssets(
  params: { keyword: string; tag?: string; page?: number; size?: number },
): Promise<AssetPage> {
  const qs = new URLSearchParams();
  qs.set('keyword', params.keyword);
  if (params.tag) qs.set('tag', params.tag);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  console.log(
    `${TAG} searchAssets keyword="${params.keyword}" tag=${params.tag ?? '-'} page=${params.page ?? 0}`,
  );
  const res = await request<ServerSlice<ServerAssetSummary>>(
    `/api/v1/assets/search?${qs.toString()}`,
  );
  return adaptSlice(res);
}

/** Assets the signed-in user has created. 401 if anonymous. Returns
   both PUBLIC and PRIVATE assets owned by the caller (PRIVATE assets
   are otherwise invisible through /assets / /assets/search). Drives
   the sticker-rehydration flow after an app reinstall. */
export async function listMyAssets(
  params: { page?: number; size?: number } = {},
): Promise<AssetPage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  const suffix = qs.toString();
  const path = `/api/v1/users/me/assets${suffix ? `?${suffix}` : ''}`;
  console.log(`${TAG} listMyAssets page=${params.page ?? 0} size=${params.size ?? '?'}`);
  const res = await request<ServerPage<ServerAssetSummary>>(path, { requireAuth: true });
  return {
    items: res.content.map(adaptAssetSummary),
    page: res.number,
    size: res.size,
    hasMore: !res.last,
  };
}

/** Tag-name based listing. The server expects an exact category name. */
export async function listAssetsByTag(
  params: { name: string; page?: number; size?: number },
): Promise<AssetPage> {
  const qs = new URLSearchParams();
  qs.set('name', params.name);
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  console.log(`${TAG} listAssetsByTag name="${params.name}" page=${params.page ?? 0}`);
  const res = await request<ServerSlice<ServerAssetSummary>>(
    `/api/v1/assets/tags?${qs.toString()}`,
  );
  return adaptSlice(res);
}

/** Detail fetch by Long PK. Auth required per backend annotation. */
export async function getAsset(id: string): Promise<AssetDetail> {
  console.log(`${TAG} getAsset id=${id}`);
  const res = await request<ServerAssetDetail>(
    `/api/v1/assets/${encodeURIComponent(id)}`,
    { requireAuth: true },
  );
  return adaptAssetDetail(res);
}

// ─── Mutations ──────────────────────────────────────────────────

export type CreateAssetInput = {
  title: string;
  description?: string;
  /** CloudFront URL of the uploaded sticker, returned by the
      `getPresignedUrl(ASSETS, image/...)` flow after a PUT. */
  imageUrl: string;
  isPublic: AssetVisibility;
  /** Optional. Backend has no public category-list endpoint yet, so
      most callers pass [] or omit. */
  categoryIds?: number[];
};

export async function createAsset(input: CreateAssetInput): Promise<AssetItem> {
  console.log(
    `${TAG} createAsset title="${input.title}" isPublic=${input.isPublic}`,
  );
  const body = {
    title: input.title,
    description: input.description,
    imageUrl: input.imageUrl,
    isPublic: input.isPublic,
    categoryIds: input.categoryIds ?? [],
  };
  const res = await request<ServerAssetSummary>('/api/v1/assets', {
    method: 'POST',
    body,
    requireAuth: true,
  });
  return adaptAssetSummary(res);
}

export type UpdateAssetInput = {
  title?: string;
  description?: string;
  isPublic?: AssetVisibility;
  categoryIds?: number[];
};

export async function updateAsset(id: string, patch: UpdateAssetInput): Promise<AssetItem> {
  console.log(
    `${TAG} updateAsset id=${id} fields=${Object.keys(patch)
      .filter((k) => (patch as Record<string, unknown>)[k] !== undefined)
      .join(',')}`,
  );
  const res = await request<ServerAssetSummary>(
    `/api/v1/assets/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: patch, requireAuth: true },
  );
  return adaptAssetSummary(res);
}

export async function deleteAsset(id: string): Promise<void> {
  console.log(`${TAG} deleteAsset id=${id}`);
  await request<void>(`/api/v1/assets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}

// ─── Likes ──────────────────────────────────────────────────────

export async function likeAsset(id: string): Promise<void> {
  console.log(`${TAG} likeAsset id=${id}`);
  await request<void>(`/api/v1/assets/${encodeURIComponent(id)}/likes`, {
    method: 'POST',
    requireAuth: true,
  });
}

export async function unlikeAsset(id: string): Promise<void> {
  console.log(`${TAG} unlikeAsset id=${id}`);
  await request<void>(`/api/v1/assets/${encodeURIComponent(id)}/likes`, {
    method: 'DELETE',
    requireAuth: true,
  });
}
