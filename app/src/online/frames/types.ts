// Public surface types for the frames module — what screens, hooks,
// and adapters speak in. Server DTOs are kept private in ./dto.ts.
//
// Identifier story:
//   - `Frame.id`       = server's shareId (UUID). The "public" handle —
//     used for navigation, share links, and `/api/v1/frames/{shareId}`
//     detail fetches.
//   - `Frame.serverId` = server's Long PK (stringified). Used for
//     ID-based endpoints that take {id}: like/unlike, update, delete.

/** Frame visibility. Mirrors the backend's PublicStatus enum. */
export type FrameVisibility = 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';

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

/**
 * Single sort vocabulary used across the frame UI.
 *   - `popular` → likeCount,desc
 *   - `latest`  → createdAt,desc
 *
 * Both mappings get an `id,desc` tiebreaker tacked on by the API layer
 * (see resolveFrameSort) so paging is stable when many rows tie.
 *
 * Aligned with the web app's ExploreSortMode and with the dropdown
 * labels ('인기순' / '최신순') so a single name flows from UI through
 * the hook into the network call. Raw Spring expressions (e.g.
 * `'createdAt,desc'`) are still accepted by the API layer as an escape
 * hatch but new code should use this enum.
 */
export type FrameSort = 'popular' | 'latest';

export type UpdateFrameInput = {
  name?: string;
  description?: string;
  isPublic?: FrameVisibility;
};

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

// ─── Phase 2B placeholders ──────────────────────────────────────
// Upload, download, and the legacy presigned-URL pair will be rebuilt
// around `/api/v1/files/presigned-url?prefix=FRAMES` and a translation
// layer (recipeJson ↔ local asset hashes) in the next migration MR.

export type UploadUrls = {
  pendingId: string;
  presetPutUrl: string;
  thumbnailPutUrl: string;
  expiresInSeconds: number;
};

export type DownloadResponse = {
  presetUrl: string;
  expiresInSeconds: number;
  downloadCount: number;
};
