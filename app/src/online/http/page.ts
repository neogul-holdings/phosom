// Shared envelope types + adapter for the paged Spring responses the
// online façade consumes. Each domain (frames / assets / photos)
// previously copy-pasted these definitions and its own hasMore
// fallback — the three impls drifted slightly even though the server
// behavior is identical.
//
// Two server-side shapes show up in practice:
//   - `Slice<T>` — `{ content, number, size, hasNext? }`. Jackson's
//     default does not serialize `hasNext()` (has-prefix), so older /
//     differently-configured servers serialize `last` instead.
//   - `Page<T>` — `{ content, number, size, totalElements, totalPages,
//     last }`. Always carries `last`.
//
// `adaptServerPage` accepts either envelope, prefers `hasNext` when
// present, falls back to `!last`, and treats absence of both as
// "no more pages" (hasMore=false) to keep infinite scrollers from
// looping forever on a malformed response.

export type ServerSlice<T> = {
  content: T[];
  hasNext?: boolean;
  last?: boolean;
  number: number;
  size: number;
};

export type ServerPage<T> = {
  content: T[];
  totalElements?: number;
  totalPages?: number;
  number: number;
  size: number;
  last?: boolean;
};

/** Client-facing paged result. Mirrors the shape every domain already
 *  exposes (`FramePage` / `AssetPage` / `PhotoPage`) — the domain
 *  aliases stay so call sites keep their named imports. */
export type Page<T> = {
  items: T[];
  page: number;
  size: number;
  hasMore: boolean;
};

export function adaptServerPage<S, T>(
  res: ServerSlice<S> | ServerPage<S>,
  adapt: (s: S) => T,
): Page<T> {
  return {
    items: res.content.map(adapt),
    page: res.number,
    size: res.size,
    hasMore: computeHasMore(res),
  };
}

function computeHasMore(res: { hasNext?: boolean; last?: boolean }): boolean {
  if (typeof res.hasNext === 'boolean') return res.hasNext;
  if (typeof res.last === 'boolean') return !res.last;
  return false;
}
