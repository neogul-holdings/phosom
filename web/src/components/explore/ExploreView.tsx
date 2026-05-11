import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Heart, Image as ImageIcon, Sticker, X, Plus, Scissors } from 'lucide-react';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { fetchApi } from '@/lib/api';
import { FrameCard } from '../home/HomeView';
import { AppHeader } from '../common/AppHeader';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { exploreStorage } from '@/utils/storage/exploreStorage';
import { FRAME_CATEGORIES, ASSET_CATEGORIES } from '@/lib/constants/categories';

export interface ExploreViewProps {
  initialCategory?: string | null;
  savedAssetIds: number[];
  onToggleSaveAsset: (id: number) => void;
  onUseFrame: (frame: any) => void;
  likedFrames: number[];
  toggleLike: (id: number, e?: React.MouseEvent) => void;
  onStartEditor?: (initialAction?: 'sticker-upload' | null) => void;
  onLogoClick?: () => void;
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
  onLogoClick,
  syncLikedFrames,
  syncLikedAssets
}: ExploreViewProps & { initialCategory?: string | null }) {
  const [activeMainTab, setActiveMainTab] = useState<'frames' | 'assets'>('frames');
  const [showStickerOptions, setShowStickerOptions] = useState(false);

  const activeTabRef = React.useRef(activeMainTab);
  React.useEffect(() => {
    activeTabRef.current = activeMainTab;
  }, [activeMainTab]);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialCategory || '전체');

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
  const observerRef = React.useRef<HTMLDivElement>(null);

  const resetListState = useCallback(() => {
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
  }, [activeMainTab]);

  const router = useRouter();

  const contentScrollRef = React.useRef<HTMLDivElement>(null);
  const isHydrated = React.useRef(false);

  // 이미 불러온 페이지를 추적하여 중복 호출 방지
  const lastFetchedFramePage = React.useRef<number>(-1);
  const lastFetchedAssetPage = React.useRef<number>(-1);
  const lastFetchedFilter = React.useRef<string>('');
  const lastFetchedQuery = React.useRef<string>('');

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const state = exploreStorage.load();
      if (state) {
        if (state.tab) setActiveMainTab(state.tab);
        if (state.filter) setActiveFilter(state.filter);
        if (state.query !== undefined) setSearchQuery(state.query);
        if (state.frames) setFrames(state.frames);
        if (state.assets) setAssets(state.assets);
        if (state.frameHasMore !== undefined) setFrameHasMore(state.frameHasMore);
        if (state.assetHasMore !== undefined) setAssetHasMore(state.assetHasMore);

        // 복구된 상태를 기록에 동기화하여 중복 호출 방지
        lastFetchedFramePage.current = state.framePage ?? 0;
        lastFetchedAssetPage.current = state.assetPage ?? 0;
        lastFetchedFilter.current = state.filter ?? '전체';
        lastFetchedQuery.current = state.query ?? '';
      }

      const savedScroll = exploreStorage.loadScroll();
      if (savedScroll > 0 && contentScrollRef.current) {
        setTimeout(() => {
          if (contentScrollRef.current) {
            contentScrollRef.current.scrollTop = savedScroll;
          }
        }, 50);
      }

      isHydrated.current = true;
    }
  }, [initialCategory]);

  React.useEffect(() => {
    if (isHydrated.current) {
      const handler = setTimeout(() => {
        exploreStorage.save({
          tab: activeMainTab,
          filter: activeFilter,
          query: searchQuery,
          frames: frames.slice(0, 100), // 최근 100개만 유지 (용량 폭발 방지)
          assets: assets.slice(0, 100),
          framePage: Math.min(framePage, 4), // 100개 기준 (20개씩 5페이지)
          assetPage: Math.min(assetPage, 4),
          frameHasMore,
          assetHasMore
        });
      }, 800);

      return () => clearTimeout(handler);
    }
  }, [activeMainTab, activeFilter, searchQuery, frames, assets, framePage, assetPage, frameHasMore, assetHasMore]);

  const handleNavigateToFrame = (frameId: number | string, shareId?: string) => {
    router.push('/frames/' + (shareId || frameId));
  };

  const handleNavigateToAsset = (assetId: number | string, fileUuid?: string) => {
    router.push(`/assets/${fileUuid || assetId}`);
  };

  React.useEffect(() => {
    if (!isHydrated.current) {
      setActiveMainTab('frames');
      if (initialCategory) {
        setActiveFilter(initialCategory);
      }
    }
  }, [initialCategory]);

  React.useEffect(() => {
    // 이미 디바운스된 쿼리와 현재 쿼리가 다를 때만 실행
    if (searchQuery === debouncedSearchQuery) return;

    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      resetListState();
    }, 400);
    return () => clearTimeout(handler);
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

    // 중복 호출 방지 체크
    const isNewFilterOrQuery = lastFetchedFilter.current !== activeFilter || lastFetchedQuery.current !== debouncedSearchQuery;
    const isAlreadyFetched = activeMainTab === 'frames'
      ? (!isNewFilterOrQuery && page === lastFetchedFramePage.current && frames.length > 0)
      : (!isNewFilterOrQuery && page === lastFetchedAssetPage.current && assets.length > 0);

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

    // AbortController 생성
    const abortController = new AbortController();
    const signal = abortController.signal;
    const currentTab = activeMainTab;

    const fetchData = async () => {
      fetchingRef.current = true;
      const qs = new URLSearchParams();
      qs.append('page', page.toString());
      qs.append('size', '20');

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
        if (activeMainTab === 'frames') setIsFrameLoading(false);
        else setIsAssetLoading(false);
      }
    };

    fetchData();

    return () => {
      abortController.abort();
      fetchingRef.current = false;
    };
  }, [activeMainTab, activeFilter, debouncedSearchQuery, framePage, assetPage, frameHasMore, assetHasMore, syncLikedFrames, syncLikedAssets]);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      {/* 상단 앱바 */}
      <AppHeader onLogoClick={onLogoClick} className="justify-between shrink-0" />

      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="pt-4 bg-bg-main z-10">
          <div className="px-6">
            {/* Main Tab Toggle */}
            <div className="flex bg-gray-100/50 p-1 rounded-2xl mb-6 shadow-inner">
              <button
                onClick={() => {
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

            <div className="flex items-center gap-2 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <Input
                  placeholder={activeMainTab === 'frames' ? "프레임 이름이나 제작자 검색..." : "스티커 이름이나 제작자 검색..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-11 bg-gray-50 border-transparent rounded-2xl h-12 focus-visible:ring-cotton-pink focus-visible:bg-white transition-all shadow-sm"
                />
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

          <div
            ref={scrollRef}
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
            className={cn("flex gap-2 overflow-x-auto pb-4 px-6 scrollbar-hide touch-pan-x", isDragging ? "cursor-grabbing" : "cursor-grab")}
          >
            {filters.map(filter => (
              <button
                key={filter}
                onClick={() => {
                  setActiveFilter(filter);
                  resetListState();
                }}
                className={cn(
                  "shrink-0 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shadow-sm border border-transparent select-none",
                  activeFilter === filter
                    ? "bg-cotton-pink text-white shadow-cotton-pink/20"
                    : "bg-white text-gray-500 hover:bg-gray-50 hover:border-gray-100"
                )}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <ScrollArea
          ref={contentScrollRef}
          onScroll={(e) => exploreStorage.saveScroll(e.currentTarget.scrollTop)}
          className="flex-1 px-6 pb-24"
        >
          {activeMainTab === 'assets' ? (
            <div className="grid grid-cols-3 gap-4 py-4">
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
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSaveAsset(asset.id);
                          }}
                          className="p-2.5 -mr-2.5 -mt-1.5 rounded-full transition-colors shrink-0"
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
                );
              })}
              {assets.length === 0 && !isAssetLoading && (
                <div className="col-span-3 py-20 text-center text-gray-400 font-bold">
                  스티커를 찾을 수 없어요.
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 py-4">
              {frames.map((frame) => (
                <FrameCard
                  key={frame.id}
                  frame={frame}
                  onClick={() => handleNavigateToFrame(frame.id, frame.shareId)}
                  liked={likedFrames.includes(frame.id)}
                  onToggleLike={(e?: React.MouseEvent) => toggleLike(frame.id, e)}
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
              {(isFrameLoading || isAssetLoading) && (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-10 h-10 border-4 border-cotton-pink border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-bold text-cotton-pink animate-pulse">불러오는 중...</p>
                </div>
              )}
            </div>
          )}
          {((activeMainTab === 'frames' && !frameHasMore && frames.length > 0) || (activeMainTab === 'assets' && !assetHasMore && assets.length > 0)) && (
            <div className="py-10 text-center text-gray-300 text-xs font-medium">
              마지막 목록입니다.
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}