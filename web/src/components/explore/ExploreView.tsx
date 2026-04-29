import React, { useState, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import { Search, Heart, Image as ImageIcon, Sticker, X, Plus } from 'lucide-react';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { fetchApi } from '@/lib/api';
import { FrameCard } from '../home/HomeView';
import { AppHeader } from '../common/AppHeader';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialCategory || '전체');
  
  // 무한 스크롤 상태 (프레임/에셋 독립 관리)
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
      frameTargetPage.current = 0;
      setFrameHasMore(true);
      setFrames([]);
      setIsFrameLoading(true);
    } else {
      setAssetPage(0);
      assetTargetPage.current = 0;
      setAssetHasMore(true);
      setAssets([]);
      setIsAssetLoading(true);
    }
  }, [activeMainTab]);

  const router = useRouter();

  const contentScrollRef = React.useRef<HTMLDivElement>(null);
  const isHydrated = React.useRef(false);
  
  const lastFetchedFramePage = React.useRef<number>(-1);
  const lastFetchedAssetPage = React.useRef<number>(-1);
  const lastFetchedFilter = React.useRef<string>('');
  const lastFetchedQuery = React.useRef<string>('');
  
  // 복구 시 목표 페이지를 추적
  const frameTargetPage = React.useRef<number>(0);
  const assetTargetPage = React.useRef<number>(0);
  const isRestoring = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('explore_state');
      if (saved) {
        try {
          const state = JSON.parse(saved);
          if (state.query !== undefined) setSearchQuery(state.query);
          if (state.tab !== undefined) setActiveMainTab(state.tab);
          if (state.filter !== undefined) setActiveFilter(state.filter);
          
          // 페이지 정보를 상태에 직접 넣지 않고 기록만 해둡니다. (페칭 로직에서 사용)
          if (state.framePage !== undefined) frameTargetPage.current = state.framePage;
          if (state.assetPage !== undefined) assetTargetPage.current = state.assetPage;
          
          // 복구된 상태를 기록에 동기화
          lastFetchedFilter.current = state.filter ?? '전체';
          lastFetchedQuery.current = state.query ?? '';
        } catch (e) {
          console.error('Failed to parse explore state', e);
        }
      }

      const savedScroll = sessionStorage.getItem('explore_scroll');
      if (savedScroll && contentScrollRef.current) {
        setTimeout(() => {
          if (contentScrollRef.current) {
            contentScrollRef.current.scrollTop = parseInt(savedScroll, 10);
          }
        }, 50);
      }

      isHydrated.current = true;
    }
  }, [initialCategory]);

  React.useEffect(() => {
    if (isHydrated.current) {
      const handler = setTimeout(() => {
        const state = {
          tab: activeMainTab,
          filter: activeFilter,
          query: searchQuery,
          framePage,
          assetPage,
          // 대량의 데이터(frames, assets)는 저장하지 않음
        };
        sessionStorage.setItem('explore_state', JSON.stringify(state));
      }, 500); // 데이터가 빠졌으므로 디바운스 시간을 줄여도 무방

      return () => clearTimeout(handler);
    }
  }, [activeMainTab, activeFilter, searchQuery, frames, assets, framePage, assetPage, frameHasMore, assetHasMore]);

  const handleNavigateToFrame = (frameId: number | string, shareId?: string) => {
    router.push('/frames/' + (shareId || frameId));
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
    ? ['전체', '이벤트', '밈', '감성', '귀여움', '개그']
    : ['전체', '밈', '텍스트', '말풍선', '꽃', '하트', '별', '음식', '리본', '기타']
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

    // 복구 중이 아닐 때만 이미 불러온 데이터인지 체크
    if (!isRestoring.current && isAlreadyFetched) {
      if (!fetchingRef.current) {
        if (isFrameLoading) setIsFrameLoading(false);
        if (isAssetLoading) setIsAssetLoading(false);
      }
      return;
    }
    
    // 더 불러올 게 없는 경우 종료 (단, 페이지가 0인 경우는 최초 로드이므로 예외)
    if (!hasMore && page > 0) return;
    
    if (activeMainTab === 'frames') {
      setIsFrameLoading(true);
    } else {
      setIsAssetLoading(true);
    }
    
    lastFetchedFilter.current = activeFilter;
    lastFetchedQuery.current = debouncedSearchQuery;

    // Ref 상태 업데이트 (순환 호출 방지)
    if (activeMainTab === 'frames') lastFetchedFramePage.current = framePage;
    else lastFetchedAssetPage.current = assetPage;

    let isCancelled = false;

    const fetchData = async () => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      isRestoring.current = true;

      try {
        const targetPage = activeMainTab === 'frames' ? frameTargetPage.current : assetTargetPage.current;
        const results: any[] = [];
        let finalHasMore = true;

        // 0페이지부터 목표 페이지까지 순차적으로(또는 한 번에) 가져오기
        // 여기서는 안전하게 0부터 목표 페이지까지 루프를 돕니다.
        for (let p = 0; p <= targetPage; p++) {
          if (isCancelled) break;
          
          const qs = new URLSearchParams();
          qs.append('page', p.toString());
          qs.append('size', '20');

          let endpoint = '';
          if (activeMainTab === 'frames') {
            endpoint = '/frames';
            if (debouncedSearchQuery) {
              endpoint = '/frames/search';
              qs.append('keyword', debouncedSearchQuery);
            } else if (activeFilter !== '전체') {
              endpoint = '/frames/tags';
              qs.append('name', activeFilter);
            }
          } else {
            endpoint = '/assets';
            if (debouncedSearchQuery) {
              endpoint = '/assets/search';
              qs.append('keyword', debouncedSearchQuery);
            } else if (activeFilter !== '전체') {
              endpoint = '/assets/tags';
              qs.append('name', activeFilter);
            }
          }

          const response = await fetchApi<any>(`${endpoint}?${qs.toString()}`);
          const data = response?.content || response;
          const isLast = response?.last ?? true;

          if (Array.isArray(data)) {
            results.push(...data);
            finalHasMore = !isLast;
            if (activeMainTab === 'frames' && syncLikedFrames && data.length > 0) {
              syncLikedFrames(data.filter((f: any) => f.isLiked).map((f: any) => f.id), data.map((f: any) => f.id));
            } else if (activeMainTab === 'assets' && syncLikedAssets && data.length > 0) {
              syncLikedAssets(data.filter((a: any) => a.isLiked).map((a: any) => a.id), data.map((a: any) => a.id));
            }
          }
          if (isLast) break; // 더 이상 데이터가 없으면 중단
        }

        if (!isCancelled) {
          if (activeMainTab === 'frames') {
            setFrames(results);
            setFrameHasMore(finalHasMore);
            // 목표 페이지 달성 후 초기화
            frameTargetPage.current = framePage; 
          } else {
            setAssets(results);
            setAssetHasMore(finalHasMore);
            assetTargetPage.current = assetPage;
          }
        }
      } catch (err) {
        console.error(`Failed to fetch ${activeMainTab}:`, err);
      } finally {
        if (!isCancelled) {
          fetchingRef.current = false;
          isRestoring.current = false;
          setIsFrameLoading(false);
          setIsAssetLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isCancelled = true;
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
                에셋
              </button>
            </div>

            <div className="flex items-center gap-2 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <Input
                  placeholder={activeMainTab === 'frames' ? "프레임 이름이나 제작자 검색..." : "에셋 이름이나 제작자 검색..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-11 bg-gray-50 border-transparent rounded-2xl h-12 focus-visible:ring-cotton-pink focus-visible:bg-white transition-all shadow-sm"
                />
              </div>
              {activeMainTab === 'assets' && (
                <button
                  onClick={() => onStartEditor?.('sticker-upload')}
                  className="w-12 h-12 flex items-center justify-center bg-cotton-pink text-white rounded-2xl active:scale-95 transition-all shadow-md shrink-0"
                  aria-label="에셋 만들기"
                >
                  <Plus size={24} />
                </button>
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
          onScroll={(e) => sessionStorage.setItem('explore_scroll', e.currentTarget.scrollTop.toString())}
          className="flex-1 px-6 pb-24"
        >
          {activeMainTab === 'assets' ? (
            <div className="grid grid-cols-3 gap-4 py-4">
              {assets.map(asset => {
                const isSaved = savedAssetIds.includes(asset.id);
                return (
                  <div key={asset.id} className="relative group">
                    <div className="aspect-square bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex items-center justify-center transition-all">
                      <img src={asset.imageUrl || asset.url} alt={asset.title || "asset"} className="w-full h-full object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
                    </div>
                    <div className="mt-2 px-1">
                      <div className="flex justify-between items-start gap-1">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-[11px] font-bold text-raccoon-dark truncate">{asset.title || '에셋'}</h4>
                          <p className="text-[9px] font-bold text-gray-400 truncate tracking-tight">@{asset.creatorNickname || asset.author || '제작자'}</p>
                        </div>
                        <button
                          onClick={() => onToggleSaveAsset(asset.id)}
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
                  에셋을 찾을 수 없어요.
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
