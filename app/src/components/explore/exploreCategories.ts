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
// with the seeded category rows in the BE migration / fixture data.

export type ExploreCategory = {
  /** Backend category name. Sent as-is to /frames/tags?name=. */
  name: string;
};

export const EXPLORE_CATEGORIES: readonly ExploreCategory[] = [
  { name: '여행' },
  { name: '음식' },
  { name: '셀카' },
  { name: '풍경' },
  { name: '일상' },
  { name: '가족' },
  { name: '동물' },
  { name: '인물' },
];
