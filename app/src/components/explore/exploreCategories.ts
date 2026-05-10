// Hardcoded category chip strip for the explore tab.
//
// The main server doesn't expose a "list all categories" endpoint
// today — categories are only addressable by exact name through
// /frames/tags?name= and /assets/tags?name=. Until the BE adds a
// discovery route this curated list is the source of truth for what
// the explore tab surfaces. Swap to a server fetch in one place when
// that endpoint lands; the chip strip and search/tag query layer
// don't otherwise care where the names came from.
//
// Names are sent verbatim to the server, so they MUST match what the
// frame uploader chose when categorizing — keep this list aligned
// with the seeded category rows in the BE migration / fixture data,
// and with web/src/lib/constants/categories.ts (FRAME_CATEGORIES) so
// app/web surface the same vocabulary to users.

export type ExploreCategory = {
  /** Backend category name. Sent as-is to /frames/tags?name=. */
  name: string;
};

export const EXPLORE_CATEGORIES: readonly ExploreCategory[] = [
  { name: '이벤트' },
  { name: '밈' },
  { name: '감성' },
  { name: '귀여움' },
  { name: '개그' },
  { name: '기타' },
];
