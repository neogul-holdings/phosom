// State machine for the sticker browser sheet's paged catalog.
//
//   query → debounced (mode: list | search)
//     → fetchPage → setItems / setHasMore
//     → onEndReached → fetchPage(page + 1)
//
// modeRef holds the latest mode independent of React's render cycle so
// in-flight responses for stale modes (the user typed, then cleared,
// then typed again) can be rejected by string equality.
//
// `enabled` mirrors the sheet's `visible` prop. When the sheet is
// closed we reset state and stop scheduling debounced effects so no
// background traffic continues. Opening the sheet kicks off exactly
// one initial list fetch — the query→'' debounce that runs on the
// next render is suppressed via skipNextQueryEffectRef.
//
// `setError` is exposed because the consumer also surfaces
// download-side failures into the same banner the catalog uses.

import { useCallback, useEffect, useRef, useState } from 'react';

import { listAssets, searchAssets, type AssetItem } from '@/online';

const TAG = '[phosom:stickers]';
const PAGE_SIZE = 30;
// Long enough that "burger" doesn't fire requests for "b", "bu",
// "bur"; short enough to feel responsive.
const DEBOUNCE_MS = 350;

type Mode = { kind: 'list' } | { kind: 'search'; keyword: string };

export type StickerCatalogState = {
  query: string;
  setQuery: (next: string) => void;
  items: AssetItem[];
  loading: boolean;
  hasMore: boolean;
  error: string | null;
  setError: (next: string | null) => void;
  handleEndReached: () => void;
};

export function useStickerCatalog({ enabled }: { enabled: boolean }): StickerCatalogState {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AssetItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const modeRef = useRef<Mode>({ kind: 'list' });
  // Set true after the visible-open effect kicks off the initial list
  // fetch. The query→'' debounce effect that runs on the next tick
  // would otherwise duplicate that request — this flag tells it to
  // skip exactly one cycle.
  const skipNextQueryEffectRef = useRef(false);

  const fetchPage = useCallback(async (mode: Mode, pageNum: number): Promise<void> => {
    if (mode.kind === 'search' && !mode.keyword.trim()) {
      // Backend rejects blank keywords with 400; stay quiet on the
      // empty-search transition until the user types or clears.
      setItems([]);
      setPage(0);
      setHasMore(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res =
        mode.kind === 'search'
          ? await searchAssets({ keyword: mode.keyword.trim(), page: pageNum, size: PAGE_SIZE })
          : await listAssets({ page: pageNum, size: PAGE_SIZE });
      // Stale-response guard: only commit if the mode didn't shift
      // between request issue and response arrival.
      if (
        modeRef.current.kind !== mode.kind ||
        (mode.kind === 'search' &&
          modeRef.current.kind === 'search' &&
          modeRef.current.keyword !== mode.keyword)
      ) {
        return;
      }
      setItems((prev) => (pageNum === 0 ? res.items : [...prev, ...res.items]));
      setPage(res.page);
      setHasMore(res.hasMore);
    } catch (e) {
      console.warn(`${TAG} fetch failed mode=${mode.kind} page=${pageNum}`, e);
      setError('스티커를 불러오지 못했어요.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Reset everything when the sheet opens — feels weirder to land on
  // a stale list/scroll position than to wait one quick fetch.
  useEffect(() => {
    if (!enabled) return;
    setQuery('');
    setItems([]);
    setPage(0);
    setHasMore(false);
    setError(null);
    modeRef.current = { kind: 'list' };
    skipNextQueryEffectRef.current = true;
    void fetchPage({ kind: 'list' }, 0);
  }, [enabled, fetchPage]);

  // Debounced re-fetch as the keyword changes. Skip while the sheet
  // isn't visible to avoid background traffic.
  useEffect(() => {
    if (!enabled) return;
    if (skipNextQueryEffectRef.current) {
      skipNextQueryEffectRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      const trimmed = query.trim();
      const mode: Mode = trimmed ? { kind: 'search', keyword: trimmed } : { kind: 'list' };
      modeRef.current = mode;
      setItems([]);
      setPage(0);
      setHasMore(false);
      void fetchPage(mode, 0);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, enabled, fetchPage]);

  const handleEndReached = useCallback(() => {
    if (loading || !hasMore) return;
    void fetchPage(modeRef.current, page + 1);
  }, [fetchPage, hasMore, loading, page]);

  return {
    query,
    setQuery,
    items,
    loading,
    hasMore,
    error,
    setError,
    handleEndReached,
  };
}
