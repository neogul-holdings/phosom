import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, Heart, Image as ImageIcon, Sticker, Plus, Scissors, ChevronDown, ChevronUp, Check } from 'lucide-react';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { fetchApi } from '@/lib/api';
import { FrameCard } from '../home/HomeView';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { exploreStorage, type ExploreSortMode } from '@/utils/storage/exploreStorage';
import { FRAME_CATEGORIES, ASSET_CATEGORIES } from '@/lib/constants/categories';
import type { EditorInitialAction } from '@/lib/editor/editorInitialAction';

const SCROLL_TOP_FAB_THRESHOLD = 320;

function appendListSortParams(qs: URLSearchParams, sortMode: ExploreSortMode) {
  if (sortMode === 'popular') {
    qs.append('sort', 'likeCount,desc');
    qs.append('sort', 'id,desc');
  } else {
    qs.append('sort', 'createdAt,desc');
    qs.append('sort', 'id,desc');
  }
}

export interface ExploreViewProps {
  initialCategory?: string | null;
  savedAssetIds: number[];
  onToggleSaveAsset: (id: number) => void;
  onUseFrame: (frame: any) => void;
  likedFrames: number[];
  toggleLike: (id: number, e?: React.MouseEvent) => void;
  onStartEditor?: (initialAction?: EditorInitialAction) => void;
  syncLikedFrames?: (likedIds: number[], allIds: number[]) => void;
  syncLikedAssets?: (likedIds: number[], allIds: number[]) => void;
}

export default function ExploreView({
  savedAssetIds,
  onToggleSaveAsset,
  onStartEditor,
  onUseFrame,
  likedFrames,
  toggleLike,
  initialCategory,
  syncLikedFrames,
  syncLikedAssets
}: ExploreViewProps) {
  const [activeMainTab, setActiveMainTab] = useState<'frames' | 'assets'>('frames');
  const [showStickerOptions, setShowStickerOptions] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const activeTabRef = React.useRef(activeMainTab);
  React.useEffect(() => {
    activeTabRef.current = activeMainTab;
  }, [activeMainTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialCategory || '전체');
  const [sortMode, setSortMode] = useState<ExploreSortMode>('latest');

  // 무한 스크롤 상태 (프레임/스티커 독립 관리)
  const [framePage, setFramePage] = useState(0);
  const [assetPage, setAssetPage] = useState(0);
  const [frameHasMore, setFrameHasMore] = useState(true);
  const [assetHasMore, setAssetHasMore] = useState(true);
  const [isFrameLoading, setIsFrameLoading] = useState(false);
  const [isAssetLoading, setIsAssetLoading] = useState(false);
  const [assets, setAssets] = useState<any[]>([]);
  const [frames, setFrames] = useState<any[]>([]);

  const fetchingRef = React.useRef(false);
  /** 정렬만 바꿀 때 하단 무한스크롤 스피너는 숨김 (목록은 로딩 중으로 두어 빈 상태 문구 방지) */
  const suppressExploreFooterSpinnerRef = React.useRef(false);
  const observerRef = React.useRef<HTMLDivElement>(null);

  const contentScrollRef = React.useRef<HTMLDivElement>(null);
  const isHydrated = React.useRef(false);
  /** 뒤로가기 등으로 복원할 세로 스크롤(px). 목록 높이가 충분해질 때까지 유지 */
  const pendingScrollTopRef = React.useRef<number | null>(null);
  /** 복원이 유효한 탭·필터·검색·정렬 키 (사용자가 목록 조건을 바꾸면 무효화) */
  const scrollRestoreKeyRef = React.useRef<string | null>(null);
  /** 스크롤 복원을 위해 자동으로 불러온 추가 페이지 수 (비정상 값·API 이상 시 상한) */
  const scrollRestoreAutoPagesRef = React.useRef(0);
  const MAX_SCROLL_RESTORE_AUTO_PAGES = 24;

  const invalidatePendingScrollRestore = React.useCallback(() => {
    scrollRestoreKeyRef.current = null;
    pendingScrollTopRef.current = null;
    scrollRestoreAutoPagesRef.current = 0;
    exploreStorage.clearScroll();
  }, []);

  const resetListState = useCallback(() => {
    invalidatePendingScrollRestore();
    if (activeMainTab === 'frames') {
      setFramePage(0);
      setFrameHasMore(true);
      setFrames([]);
      setIsFrameLoading(true);
    } else {
      setAssetPage(0);
      setAssetHasMore(true);
      setAssets([]);
      setIsAssetLoading(true);
    }
  }, [activeMainTab, invalidatePendingScrollRestore]);

  const router = useRouter();

  // 이미 불러온 페이지를 추적하여 중복 호출 방지
  const lastFetchedFramePage = React.useRef<number>(-1);
  const lastFetchedAssetPage = React.useRef<number>(-1);
  const lastFetchedFilter = React.useRef<string>('');
  const lastFetchedQuery = React.useRef<string>('');
  const lastFetchedSortMode = React.useRef<ExploreSortMode | ''>('');

  const listRestoreKey = React.useCallback(
    () =>
      `${activeMainTab}|${activeFilter}|${debouncedSearchQuery}|${sortMode}`,
    [activeMainTab, activeFilter, debouncedSearchQuery, sortMode]
  );

  React.useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const state = exploreStorage.load();
    let restoreKey: string;
    if (state) {
      if (state.tab) setActiveMainTab(state.tab);
      if (state.filter) setActiveFilter(state.filter);
      if (state.query !== undefined) {
        setSearchQuery(state.query);
        setDebouncedSearchQuery(state.query);
      }
      if (state.sortMode === 'latest' || state.sortMode === 'popular') {
        setSortMode(state.sortMode);
      }
      lastFetchedFramePage.current = -1;
      lastFetchedAssetPage.current = -1;
      lastFetchedFilter.current = '';
      lastFetchedQuery.current = '';
      lastFetchedSortMode.current = '';
      restoreKey = `${state.tab ?? 'frames'}|${state.filter ?? '전체'}|${state.query ?? ''}|${state.sortMode ?? 'latest'}`;
    } else {
      setActiveMainTab('frames');
      if (initialCategory) setActiveFilter(initialCategory);
      restoreKey = `frames|${initialCategory || '전체'}||latest`;
    }
    scrollRestoreKeyRef.current = restoreKey;
    const savedScroll = exploreStorage.loadScroll();
    pendingScrollTopRef.current = savedScroll > 0 ? savedScroll : null;
    scrollRestoreAutoPagesRef.current = 0;
    isHydrated.current = true;
  }, [initialCategory]);

  /** 목록 높이·이미지 로드로 scrollHeight만 변할 때 scrollTop만 맞춤 (페이지 증가 없음) */
  React.useEffect(() => {
    const el = contentScrollRef.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const applyDomScroll = () => {
      const pending = pendingScrollTopRef.current;
      if (pending == null || pending <= 0) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const TOL = 10;
      el.scrollTop = Math.min(pending, maxScroll);
      if (
        Math.abs(el.scrollTop - pending) <= TOL ||
        maxScroll + TOL >= pending
      ) {
        pendingScrollTopRef.current = null;
        scrollRestoreKeyRef.current = null;
        scrollRestoreAutoPagesRef.current = 0;
      }
    };
    const ro = new ResizeObserver(() => {
      if (pendingScrollTopRef.current == null) return;
      clearTimeout(t);
      t = setTimeout(applyDomScroll, 48);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, [activeMainTab, frames.length, assets.length]);

  /** 스크롤 영역에 가능한 만큼 즉시 반영 + 복원 종료 판정 (페이지 자동 증가는 하지 않음 → 무한 setState 방지) */
  React.useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const pending = pendingScrollTopRef.current;
    const expectedKey = scrollRestoreKeyRef.current;
    if (pending == null || pending <= 0 || expectedKey == null) return;
    if (listRestoreKey() !== expectedKey) return;

    const el = contentScrollRef.current;
    if (!el) return;

    const loading = activeMainTab === 'frames' ? isFrameLoading : isAssetLoading;
    if (loading) return;

    const hasMore = activeMainTab === 'frames' ? frameHasMore : assetHasMore;
    const listLen = activeMainTab === 'frames' ? frames.length : assets.length;
    if (listLen === 0 && !hasMore) {
      pendingScrollTopRef.current = null;
      scrollRestoreKeyRef.current = null;
      scrollRestoreAutoPagesRef.current = 0;
      return;
    }

    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const TOL = 10;
    el.scrollTop = Math.min(pending, maxScroll);

    if (
      Math.abs(el.scrollTop - pending) <= TOL ||
      maxScroll + TOL >= pending ||
      !hasMore ||
      scrollRestoreAutoPagesRef.current >= MAX_SCROLL_RESTORE_AUTO_PAGES
    ) {
      pendingScrollTopRef.current = null;
      scrollRestoreKeyRef.current = null;
      scrollRestoreAutoPagesRef.current = 0;
    }
  }, [
    listRestoreKey,
    isFrameLoading,
    isAssetLoading,
    frames.length,
    assets.length,
    frameHasMore,
    assetHasMore,
    framePage,
    assetPage,
    activeMainTab,
  ]);

  /**
   * 현재 페이지까지 fetch가 끝난 뒤에만 다음 페이지 요청.
   * useLayoutEffect에서 setFramePage 하면 fetch(useEffect)보다 먼저 돌아가며 연속 증가(Maximum update depth)가 난다.
   */
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const pending = pendingScrollTopRef.current;
    const expectedKey = scrollRestoreKeyRef.current;
    if (pending == null || pending <= 0 || expectedKey == null) return;
    if (listRestoreKey() !== expectedKey) return;

    const loading = activeMainTab === 'frames' ? isFrameLoading : isAssetLoading;
    if (loading || fetchingRef.current) return;

    const el = contentScrollRef.current;
    if (!el) return;

    const hasMore = activeMainTab === 'frames' ? frameHasMore : assetHasMore;
    const listLen = activeMainTab === 'frames' ? frames.length : assets.length;
    if (listLen === 0 || !hasMore) return;

    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const TOL = 10;
    if (maxScroll + TOL >= pending) return;

    const fetchedThrough =
      activeMainTab === 'frames'
        ? lastFetchedFramePage.current
        : lastFetchedAssetPage.current;
    const page = activeMainTab === 'frames' ? framePage : assetPage;
    if (fetchedThrough !== page) return;

    if (scrollRestoreAutoPagesRef.current >= MAX_SCROLL_RESTORE_AUTO_PAGES) {
      const ms = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.min(pending, ms);
      pendingScrollTopRef.current = null;
      scrollRestoreKeyRef.current = null;
      scrollRestoreAutoPagesRef.current = 0;
      return;
    }

    scrollRestoreAutoPagesRef.current += 1;
    if (activeMainTab === 'frames') setFramePage((p) => p + 1);
    else setAssetPage((p) => p + 1);
  }, [
    listRestoreKey,
    isFrameLoading,
    isAssetLoading,
    frames.length,
    assets.length,
    frameHasMore,
    assetHasMore,
    framePage,
    assetPage,
    activeMainTab,
  ]);

  React.useEffect(() => {
    if (isHydrated.current) {
      const handler = setTimeout(() => {
        exploreStorage.save({
          tab: activeMainTab,
          filter: activeFilter,
          query: searchQuery,
          sortMode,
        });
      }, 800);

      return () => clearTimeout(handler);
    }
  }, [activeMainTab, activeFilter, searchQuery, sortMode]);

  const handleNavigateToFrame = (frameId: number | string, shareId?: string) => {
    router.push('/frames/' + (shareId || frameId));
  };

  const handleNavigateToAsset = (assetId: number | string, fileUuid?: string) => {
    router.push(`/assets/${fileUuid || assetId}`);
  };

  const handleScrollToTop = useCallback(() => {
    const el = contentScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
    exploreStorage.saveScroll(0);
    pendingScrollTopRef.current = null;
    setShowScrollTop(false);
  }, []);

  React.useEffect(() => {
    // 이미 디바운스된 쿼리와 현재 쿼리가 다를 때만 실행
    if (searchQuery === debouncedSearchQuery) return;

    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      resetListState();
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery, debouncedSearchQuery, resetListState]);

  const handleClearSearch = useCallback(() => {
    if (searchQuery === '' && debouncedSearchQuery === '') return;
    setSearchQuery('');
    setDebouncedSearchQuery('');
    resetListState();
  }, [searchQuery, debouncedSearchQuery, resetListState]);

  const filters = useMemo(() => activeMainTab === 'frames'
    ? ['전체', ...FRAME_CATEGORIES.map(c => c.name)]
    : ['전체', ...ASSET_CATEGORIES.map(c => c.name)]
    , [activeMainTab]);

  React.useEffect(() => {
    if (!filters.includes(activeFilter)) {
      setActiveFilter('전체');
      resetListState();
    }
  }, [filters, activeFilter, resetListState]);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [startX, setStartX] = React.useState(0);
  const [scrollLeft, setScrollLeft] = React.useState(0);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  };
  const handleMouseLeave = () => setIsDragging(false);
  const handleMouseUp = () => setIsDragging(false);
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    scrollRef.current.scrollLeft = scrollLeft - walk;
  };

  const applySortMode = useCallback((mode: ExploreSortMode) => {
    if (mode === sortMode) return;
    invalidatePendingScrollRestore();
    suppressExploreFooterSpinnerRef.current = true;
    setSortMode(mode);
    setFramePage(0);
    setAssetPage(0);
    setFrameHasMore(true);
    setAssetHasMore(true);
    setFrames([]);
    setAssets([]);
    if (activeMainTab === 'frames') {
      setIsFrameLoading(true);
    } else {
      setIsAssetLoading(true);
    }
    lastFetchedFramePage.current = -1;
    lastFetchedAssetPage.current = -1;
    lastFetchedFilter.current = '';
    lastFetchedQuery.current = '';
    lastFetchedSortMode.current = '';
  }, [sortMode, activeMainTab, invalidatePendingScrollRestore]);



  // 무한 스크롤 옵저버
  const handleObserver = React.useCallback((entries: IntersectionObserverEntry[]) => {
    const target = entries[0];
    const currentListEmpty = activeMainTab === 'frames' ? frames.length === 0 : assets.length === 0;
    const hasMore = activeMainTab === 'frames' ? frameHasMore : assetHasMore;

    if (target.isIntersecting && hasMore && !fetchingRef.current && !currentListEmpty) {
      if (activeMainTab === 'frames') setFramePage(prev => prev + 1);
      else setAssetPage(prev => prev + 1);
    }
  }, [frameHasMore, assetHasMore, activeMainTab, frames.length, assets.length]);

  React.useEffect(() => {
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    if (observerRef.current) observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [handleObserver]);

  // 데이터 패칭
  React.useEffect(() => {
    const hasMore = activeMainTab === 'frames' ? frameHasMore : assetHasMore;
    const page = activeMainTab === 'frames' ? framePage : assetPage;

    // 중복 호출 방지 체크 (필터·검색·정렬 중 하나라도 바뀌면 새 목록)
    const isNewListKey =
      lastFetchedFilter.current !== activeFilter ||
      lastFetchedQuery.current !== debouncedSearchQuery ||
      lastFetchedSortMode.current !== sortMode;
    const isAlreadyFetched = activeMainTab === 'frames'
      ? (!isNewListKey && page === lastFetchedFramePage.current && frames.length > 0)
      : (!isNewListKey && page === lastFetchedAssetPage.current && assets.length > 0);

    // 더 불러올 게 없거나, 이미 불러오는 중이거나, 이미 불러온 데이터인 경우 종료
    if (!hasMore || fetchingRef.current || isAlreadyFetched) {
      if (!fetchingRef.current) {
        if (isFrameLoading) setIsFrameLoading(false);
        if (isAssetLoading) setIsAssetLoading(false);
      }
      return;
    }

    if (activeMainTab === 'frames') {
      setIsFrameLoading(true);
    } else {
      setIsAssetLoading(true);
    }

    lastFetchedFilter.current = activeFilter;
    lastFetchedQuery.current = debouncedSearchQuery;
    lastFetchedSortMode.current = sortMode;

    // AbortController 생성
    const abortController = new AbortController();
    const signal = abortController.signal;
    const currentTab = activeMainTab;

    const fetchData = async () => {
      fetchingRef.current = true;
      const qs = new URLSearchParams();
      qs.append('page', page.toString());
      qs.append('size', '20');
      appendListSortParams(qs, sortMode);

      let endpoint = '';
      if (activeMainTab === 'frames') {
        endpoint = '/frames';
        if (debouncedSearchQuery) {
          endpoint = '/frames/search';
          qs.append('keyword', debouncedSearchQuery);
          if (activeFilter !== '전체') {
            qs.append('tag', activeFilter);
          }
        } else if (activeFilter !== '전체') {
          endpoint = '/frames/tags';
          qs.append('name', activeFilter);
        }
      } else {
        endpoint = '/assets';
        if (debouncedSearchQuery) {
          endpoint = '/assets/search';
          qs.append('keyword', debouncedSearchQuery);
          if (activeFilter !== '전체') {
            qs.append('tag', activeFilter);
          }
        } else if (activeFilter !== '전체') {
          endpoint = '/assets/tags';
          qs.append('name', activeFilter);
        }
      }

      try {
        const response = await fetchApi<any>(`${endpoint}?${qs.toString()}`, { signal });

        // 탭이 바뀌었는지 한 번 더 체크
        if (activeTabRef.current !== currentTab) return;

        const data = response?.content || response;
        const isLast = response?.last ?? true;

        if (Array.isArray(data)) {
          if (activeMainTab === 'frames') {
            setFrames(prev => {
              if (framePage === 0) return data;
              const newItems = data.filter((newItem: any) => !prev.some((p: any) => p.id === newItem.id));
              return [...prev, ...newItems];
            });
            setFrameHasMore(!isLast);
            lastFetchedFramePage.current = framePage;
            if (data.length > 0 && syncLikedFrames) {
              syncLikedFrames(data.filter((f: any) => f.isLiked).map((f: any) => f.id), data.map((f: any) => f.id));
            }
          } else {
            setAssets(prev => {
              if (assetPage === 0) return data;
              const newItems = data.filter((newItem: any) => !prev.some((p: any) => p.id === newItem.id));
              return [...prev, ...newItems];
            });
            setAssetHasMore(!isLast);
            lastFetchedAssetPage.current = assetPage;
            if (data.length > 0 && syncLikedAssets) {
              syncLikedAssets(data.filter((a: any) => a.isLiked).map((a: any) => a.id), data.map((a: any) => a.id));
            }
          }
        } else {
          if (activeMainTab === 'frames') {
            if (framePage === 0) setFrames([]);
            setFrameHasMore(false);
          } else {
            if (assetPage === 0) setAssets([]);
            setAssetHasMore(false);
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          console.log('API call aborted');
          return;
        }
        console.error(`Failed to fetch ${activeMainTab}:`, err);
        if (activeMainTab === 'frames') {
          if (framePage === 0) setFrames([]);
          setFrameHasMore(false);
        } else {
          if (assetPage === 0) setAssets([]);
          setAssetHasMore(false);
        }
      } finally {
        fetchingRef.current = false;
        suppressExploreFooterSpinnerRef.current = false;
        if (activeMainTab === 'frames') setIsFrameLoading(false);
        else setIsAssetLoading(false);
      }
    };

    fetchData();

    return () => {
      abortController.abort();
      fetchingRef.current = false;
    };
  }, [activeMainTab, activeFilter, debouncedSearchQuery, sortMode, framePage, assetPage, frameHasMore, assetHasMore]);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      <div className="flex-1 overflow-hidden flex flex-col relative">
        <div className="pt-[calc(1.25rem+env(safe-area-inset-top,0px))] bg-bg-main z-10 shrink-0">
          <div className="px-6">
            {/* Main Tab Toggle */}
            <div className="flex bg-gray-100/50 p-1 rounded-2xl mb-3 shadow-inner">
              <button
                onClick={() => {
                  if (activeMainTab !== 'frames') invalidatePendingScrollRestore();
                  setActiveMainTab('frames');
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all relative z-10",
                  activeMainTab === 'frames' ? "text-raccoon-dark" : "text-gray-400"
                )}
              >
                {activeMainTab === 'frames' && (
                  <motion.div
                    layoutId="activeExploreTab"
                    className="absolute inset-0 bg-white rounded-xl shadow-sm -z-10"
                  />
                )}
                <ImageIcon size={16} />
                프레임
              </button>
              <button
                onClick={() => {
                  if (activeMainTab !== 'assets') invalidatePendingScrollRestore();
                  setActiveMainTab('assets');
                }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all relative z-10",
                  activeMainTab === 'assets' ? "text-cotton-pink" : "text-gray-400"
                )}
              >
                {activeMainTab === 'assets' && (
                  <motion.div
                    layoutId="activeExploreTab"
                    className="absolute inset-0 bg-white rounded-xl shadow-sm -z-10"
                  />
                )}
                <Sticker size={16} />
                스티커
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <Input
                  placeholder={activeMainTab === 'frames' ? "프레임 이름이나 제작자 검색..." : "스티커 이름이나 제작자 검색..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={cn(
                    'pl-11 bg-gray-50 border-transparent rounded-2xl h-12 focus-visible:ring-cotton-pink focus-visible:bg-white transition-all shadow-sm',
                    (searchQuery || debouncedSearchQuery) && 'pr-11'
                  )}
                />
                {(searchQuery || debouncedSearchQuery) && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 transition-colors"
                    aria-label="검색어 지우기"
                  >
                    <X size={18} strokeWidth={2.5} />
                  </button>
                )}
              </div>
              {activeMainTab === 'assets' && (
                <div className="relative shrink-0">
                  <AnimatePresence>
                    {showStickerOptions && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                        className="absolute bottom-full right-0 mb-3 bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 flex flex-col gap-1 w-32 z-50 overflow-hidden"
                      >
                        <button
                          onClick={() => {
                            onStartEditor?.('sticker-upload:remove-bg');
                            setShowStickerOptions(false);
                          }}
                          className="flex items-center gap-2 px-3 py-2.5 hover:bg-cotton-pink/5 rounded-xl transition-colors group"
                        >
                          <Scissors size={14} className="text-cotton-pink" />
                          <span className="text-[11px] font-black text-gray-600 group-hover:text-cotton-pink">배경 제거</span>
                        </button>
                        <button
                          onClick={() => {
                            onStartEditor?.('sticker-upload:normal');
                            setShowStickerOptions(false);
                          }}
                          className="flex items-center gap-2 px-3 py-2.5 hover:bg-gray-50 rounded-xl transition-colors group"
                        >
                          <ImageIcon size={14} className="text-gray-400" />
                          <span className="text-[11px] font-black text-gray-600 group-hover:text-gray-900">원본 등록</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  <button
                    onClick={() => setShowStickerOptions(!showStickerOptions)}
                    className={cn(
                      "w-12 h-12 flex items-center justify-center rounded-2xl active:scale-95 transition-all shadow-md shrink-0",
                      showStickerOptions ? "bg-gray-800 text-white rotate-45" : "bg-cotton-pink text-white"
                    )}
                    aria-label="스티커 만들기"
                  >
                    <Plus size={24} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 py-1 pl-6 pr-2">
            <div
              ref={scrollRef}
              onMouseDown={handleMouseDown}
              onMouseLeave={handleMouseLeave}
              onMouseUp={handleMouseUp}
              onMouseMove={handleMouseMove}
              className={cn(
                'flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1.5 scrollbar-hide touch-pan-x',
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              )}
            >
              {filters.map(filter => (
                <button
                  key={filter}
                  onClick={() => {
                    setActiveFilter(filter);
                    resetListState();
                  }}
                  className={cn(
                    'shrink-0 select-none rounded-full border border-transparent px-3 py-1.5 text-[11px] font-bold leading-snug whitespace-nowrap shadow-sm transition-all',
                    activeFilter === filter
                      ? 'bg-cotton-pink text-white shadow-cotton-pink/20'
                      : 'bg-white text-gray-500 hover:border-gray-100 hover:bg-gray-50'
                  )}
                >
                  {filter}
                </button>
              ))}
            </div>
            <div className="flex shrink-0 items-center self-center py-1.5 pl-1 pr-4">
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    'flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 rounded-xl border border-cotton-pink/30 bg-cotton-pink px-3 text-xs font-bold text-white shadow-md shadow-cotton-pink/25 outline-none',
                    'transition-colors hover:bg-cotton-pink/90 focus-visible:ring-2 focus-visible:ring-cotton-pink focus-visible:ring-offset-2 data-popup-open:bg-cotton-pink'
                  )}
                  aria-label="목록 정렬"
                >
                  {sortMode === 'latest' ? '최신순' : '인기순'}
                  <ChevronDown className="size-4 shrink-0 text-white/85" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="min-w-[9.5rem] border border-cotton-pink/25 bg-white p-1.5 shadow-lg shadow-cotton-pink/15 ring-1 ring-cotton-pink/10"
                >
                  <DropdownMenuItem
                    className="cursor-pointer gap-2 px-2.5 py-2 text-xs font-bold hover:bg-cotton-pink/10 focus:bg-cotton-pink/10 focus:text-raccoon-dark"
                    onClick={() => applySortMode('latest')}
                  >
                    최신순
                    <Check
                      className={cn(
                        'ml-auto size-4 shrink-0 text-cotton-pink',
                        sortMode !== 'latest' && 'invisible'
                      )}
                      aria-hidden
                    />
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer gap-2 px-2.5 py-2 text-xs font-bold hover:bg-cotton-pink/10 focus:bg-cotton-pink/10 focus:text-raccoon-dark"
                    onClick={() => applySortMode('popular')}
                  >
                    인기순
                    <Check
                      className={cn(
                        'ml-auto size-4 shrink-0 text-cotton-pink',
                        sortMode !== 'popular' && 'invisible'
                      )}
                      aria-hidden
                    />
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>

        <ScrollArea
          ref={contentScrollRef}
          hideScrollbar={false}
          onScroll={(e) => {
            const top = e.currentTarget.scrollTop;
            exploreStorage.saveScroll(top);
            setShowScrollTop(top > SCROLL_TOP_FAB_THRESHOLD);
          }}
          className="flex-1 px-6 pb-14 scrollbar-thin"
        >
          {activeMainTab === 'assets' ? (
            <div className="grid grid-cols-3 gap-4 pb-4">
              {assets.map(asset => {
                const isSaved = savedAssetIds.includes(asset.id);
                return (
                  <div 
                    key={asset.id} 
                    className="relative group cursor-pointer"
                    onClick={() => handleNavigateToAsset(asset.id, asset.fileUuid)}
                  >
                    <div className="aspect-square bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex items-center justify-center transition-all hover:shadow-md hover:border-cotton-pink/30">
                      <img src={asset.imageUrl || asset.url} alt={asset.title || "asset"} className="w-full h-full object-contain drop-shadow-sm transition-transform group-hover:scale-105" referrerPolicy="no-referrer" />
                    </div>
                    <div className="mt-2 px-1">
                      <div className="flex justify-between items-start gap-1">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-[11px] font-bold text-raccoon-dark truncate group-hover:text-cotton-pink transition-colors">{asset.title || '스티커'}</h4>
                          <p className="text-[9px] font-bold text-gray-400 truncate tracking-tight">@{asset.creatorNickname || asset.author || '제작자'}</p>
                        </div>
                        <div className="flex flex-col items-center -mr-2.5 -mt-1.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSaveAsset(asset.id);
                            }}
                            className="p-2.5 rounded-full transition-colors"
                          >
                            <Heart
                              size={16}
                              className={cn(
                                "transition-colors",
                                isSaved ? "fill-cotton-pink text-cotton-pink" : "text-gray-300"
                              )}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {assets.length === 0 && !isAssetLoading && (
                <div className="col-span-3 py-20 text-center text-gray-400 font-bold">
                  스티커를 찾을 수 없어요.
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 pb-4">
              {frames.map((frame) => (
                <FrameCard
                  key={frame.id}
                  frame={frame}
                  onClick={() => handleNavigateToFrame(frame.id, frame.shareId)}
                  liked={likedFrames.includes(frame.id)}
                  onToggleLike={(e?: React.MouseEvent) => {
                    toggleLike(frame.id, e);
                  }}
                  showLike={true}
                  showCount={false}
                />
              ))}
              {frames.length === 0 && !isFrameLoading && (
                <div className="col-span-2 py-20 text-center text-gray-400 font-bold">
                  프레임을 찾을 수 없어요.
                </div>
              )}
            </div>
          )}

          {/* 무한 스크롤 관찰 타겟 및 로딩 인디케이터 */}
          {((activeMainTab === 'frames' && frameHasMore) || (activeMainTab === 'assets' && assetHasMore)) && (
            <div ref={observerRef} className="h-20 w-full flex items-center justify-center mt-4 mb-8">
              {(isFrameLoading || isAssetLoading) && !suppressExploreFooterSpinnerRef.current && (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 border-4 border-cotton-pink border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-bold text-cotton-pink animate-pulse">불러오는 중...</p>
                </div>
              )}
            </div>
          )}
          {((activeMainTab === 'frames' && !frameHasMore && frames.length > 0) || (activeMainTab === 'assets' && !assetHasMore && assets.length > 0)) && (
            <div className="pt-3 pb-0 text-center text-gray-300 text-xs font-medium">
              마지막 목록입니다.
            </div>
          )}
        </ScrollArea>

        <AnimatePresence>
          {showScrollTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              onClick={handleScrollToTop}
              className="absolute right-5 bottom-5 z-20 flex size-11 items-center justify-center rounded-full bg-cotton-pink text-white shadow-lg shadow-cotton-pink/30 active:scale-95"
              aria-label="맨 위로"
            >
              <ChevronUp size={22} strokeWidth={2.5} aria-hidden />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}