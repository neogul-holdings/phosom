// Typed wrappers over the main-server photo endpoints. Mirrors the
// shape of online/assets and online/frames: server DTOs in, client
// `Photo` out.
//
// Identifier story: photos use a single Long PK (string-encoded on
// the client side to match the rest of the online façade). The
// `frameId` carried on each photo is also a Long PK — same encoding.
// `frameTitle` is denormalized on the server response so the gallery
// can label tiles without an extra getFrame() round-trip per photo.

import { request } from '../http/client';

const TAG = '[phosom:photos]';

export type Photo = {
  /** Server PK as string. Used for DELETE /photos/{id}. */
  id: string;
  /** CDN URL of the composited image. */
  imageUrl: string;
  /** Server frame PK (Long, stringified). Identifies which frame was
     used to shoot — required by the create endpoint. */
  frameId: string;
  /** Denormalized frame title for tile labels. */
  frameTitle: string;
  createdAt: string;
};

export type PhotoPage = {
  items: Photo[];
  page: number;
  size: number;
  hasMore: boolean;
};

// ─── Server DTOs (mirror backend) ───────────────────────────────

// PhotoResponse.java — list/detail
type ServerPhoto = {
  id: number;
  imageUrl: string;
  frameId: number;
  frameTitle: string;
  createdAt: string;
};

// PhotoSaveResponse.java — create
type ServerPhotoSaveResponse = {
  id: number;
  frameId: number;
  imageUrl: string;
  createdAt: string;
};

type ServerPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
};

function adaptPhoto(s: ServerPhoto): Photo {
  return {
    id: String(s.id),
    imageUrl: s.imageUrl,
    frameId: String(s.frameId),
    frameTitle: s.frameTitle,
    createdAt: s.createdAt,
  };
}

function adaptSavedPhoto(s: ServerPhotoSaveResponse, frameTitle: string): Photo {
  // The save response omits frameTitle since the caller already knows
  // it (they're saving from the matching frame). Pass it through so
  // the resulting Photo round-trips with full data.
  return {
    id: String(s.id),
    imageUrl: s.imageUrl,
    frameId: String(s.frameId),
    frameTitle,
    createdAt: s.createdAt,
  };
}

// ─── Listings ───────────────────────────────────────────────────

export async function listMyPhotos(
  params: { page?: number; size?: number } = {},
): Promise<PhotoPage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.size !== undefined) qs.set('size', String(params.size));
  const suffix = qs.toString();
  const path = `/api/v1/users/me/photos${suffix ? `?${suffix}` : ''}`;
  console.log(`${TAG} listMyPhotos page=${params.page ?? 0} size=${params.size ?? '?'}`);
  const res = await request<ServerPage<ServerPhoto>>(path, { requireAuth: true });
  return {
    items: res.content.map(adaptPhoto),
    page: res.number,
    size: res.size,
    hasMore: !res.last,
  };
}

// ─── Mutations ──────────────────────────────────────────────────

export type SavePhotoInput = {
  /** Server frame PK (Long as string). */
  frameId: string;
  /** CDN URL returned by the presigned-PUT flow. */
  imageUrl: string;
  /** Caller-known title for echo into the returned Photo. Not sent to
     the server (it's denormalized from the frame on the read side). */
  frameTitle: string;
};

export async function savePhoto(input: SavePhotoInput): Promise<Photo> {
  console.log(`${TAG} savePhoto frameId=${input.frameId}`);
  const body = {
    frameId: Number(input.frameId),
    imageUrl: input.imageUrl,
  };
  const res = await request<ServerPhotoSaveResponse>('/api/v1/photos', {
    method: 'POST',
    body,
    requireAuth: true,
  });
  console.log(`${TAG} saved id=${res.id}`);
  return adaptSavedPhoto(res, input.frameTitle);
}

export async function deletePhoto(id: string): Promise<void> {
  console.log(`${TAG} deletePhoto id=${id}`);
  await request<void>(`/api/v1/photos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}
