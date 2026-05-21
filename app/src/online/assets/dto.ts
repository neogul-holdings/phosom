// Network boundary for the assets module.
//
// Holds the server-side DTO shapes (mirrors of the backend's response
// classes) and the adapters that turn them into the client-facing
// `AssetItem` / `AssetDetail` / `AssetPage`. Kept module-internal —
// facade `online/index.ts` does NOT re-export from here, so a future
// server-shape change stays contained within api.ts + dto.ts.

import { adaptServerPage, type ServerSlice } from '../http/page';

import type { AssetDetail, AssetItem, AssetPage, AssetVisibility } from './types';

// ─── Server DTOs (mirror backend) ───────────────────────────────

// AssetResponse.java — listing endpoints
export type ServerAssetSummary = {
  id: number;
  creatorId: number;
  creatorNickname: string;
  title: string;
  imageUrl: string;
  isPublic: string;
  isLiked: boolean;
};

// AssetDetailResponse.java — detail endpoint
export type ServerAssetDetail = {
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

// ─── DTO → Asset ────────────────────────────────────────────────

export function asVisibility(value: string | undefined | null): AssetVisibility {
  return value === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
}

export function adaptAssetSummary(s: ServerAssetSummary): AssetItem {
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

export function adaptAssetDetail(d: ServerAssetDetail): AssetDetail {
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

export function adaptSlice(res: ServerSlice<ServerAssetSummary>): AssetPage {
  return adaptServerPage(res, adaptAssetSummary);
}
