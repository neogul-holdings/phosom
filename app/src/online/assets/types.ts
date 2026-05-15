// Public surface types for the assets module — what screens, hooks,
// and adapters speak in. Server DTOs are kept private in ./dto.ts.
//
// The asset domain on the backend currently powers the editor's
// sticker rail — anything browseable from the canvas comes through
// these calls. Identifier story is single-PK: there is no shareId
// equivalent here (unlike frames). The CDN URL on `imageUrl` is what
// the client downloads and ingests into the local AssetStore.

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

export type UpdateAssetInput = {
  title?: string;
  description?: string;
  isPublic?: AssetVisibility;
  categoryIds?: number[];
};
