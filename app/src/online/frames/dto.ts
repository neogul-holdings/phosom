// Network boundary for the frames module.
//
// Holds the server-side DTO shapes (mirrors of the backend's response
// classes) and the adapters that turn them into the client-facing
// `Frame` / `FramePage`. Kept module-internal — facade `index.ts` does
// NOT re-export from here, so a future server-shape change stays
// contained within api.ts + dto.ts.

import type { Frame, FramePage, FrameVisibility } from './types';

// ─── Server DTOs (mirrors backend) ──────────────────────────────

// backend/.../FrameResponse.java — list endpoints
export type ServerFrameSummary = {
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
export type ServerFrameDetail = {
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
  /** Server populates this from the JWT — anonymous viewers always get
      false. Old server builds that predate the field omit it; we treat
      undefined as false at the adapter. */
  isLiked?: boolean;
};

// backend/.../FrameCreateResponse.java — server's create-time DTO. Lean
// on purpose: title + visibility + ids so the client can route to the
// new detail screen by shareId without a follow-up GET.
export type ServerFrameCreateResponse = {
  id: number;
  shareId: string;
  title: string;
  isPublic: string;
  createdAt: string;
};

// Spring Slice<T> — used by /api/v1/frames listing
export type ServerSlice<T> = {
  content: T[];
  hasNext: boolean;
  number: number;
  size: number;
};

// Spring Page<T> — used by /api/v1/users/me/frames
export type ServerPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
};

// ─── DTO → Frame ────────────────────────────────────────────────

export function asVisibility(value: string | undefined | null): FrameVisibility {
  if (value === 'LINK_ONLY' || value === 'PRIVATE') return value;
  return 'PUBLIC';
}

export function adaptFrameSummary(s: ServerFrameSummary): Frame {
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

export function adaptFrameDetail(d: ServerFrameDetail): Frame {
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
    // Anonymous viewers and old server builds that omit the field
    // both resolve to false here. The header like toggle takes false
    // as "not liked" so the heart starts outlined; the very first
    // toggle reconciles against the real server state.
    likedByMe: d.isLiked ?? false,
    isPublic: asVisibility(d.isPublic),
  };
}

export function adaptListing(
  res: ServerSlice<ServerFrameSummary> | ServerPage<ServerFrameSummary>,
): FramePage {
  return {
    items: res.content.map(adaptFrameSummary),
    page: res.number,
    size: res.size,
    hasMore: 'hasNext' in res ? res.hasNext : !res.last,
  };
}
