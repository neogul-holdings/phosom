import React, { useState, useMemo } from 'react';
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
  savedStickerIds: number[];
  onToggleSaveSticker: (id: number) => void;
  onUseFrame: (frame: any) => void;
  likedFrames: number[];
  toggleLike: (id: number, e?: React.MouseEvent) => void;
  onStartEditor?: (initialAction?: 'sticker-upload' | null) => void;
  onLogoClick?: () => void;
  syncLikedFrames?: (likedIds: number[], allIds: number[]) => void;
  syncLikedAssets?: (likedIds: number[], allIds: number[]) => void;
}

export default function ExploreView({ 
  savedStickerIds, 
  onToggleSaveSticker, 
  onStartEditor,
  onUseFrame,
  likedFrames,
  toggleLike,
  initialCategory,
  onLogoClick,
  syncLikedFrames,
  syncLikedAssets
}: ExploreViewProps & { initialCategory?: string | null }) {
  const [activeMainTab, setActiveMainTab] = useState<'frames' | 'stickers'>('frames');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialCategory || '전체');
  const router = useRouter();
  
  const contentScrollRef = React.useRef<HTMLDivElement>(null);
  const isHydrated = React.useRef(false);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('explore_state');
      if (saved) {
        try {
          const state = JSON.parse(saved);
          if (state.tab) setActiveMainTab(state.tab);
          if (state.filter && !initialCategory) setActiveFilter(state.filter);
          if (state.query !== undefined) setSearchQuery(state.query);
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
      const state = {
        tab: activeMainTab,
        filter: activeFilter,
        query: searchQuery
      };
      sessionStorage.setItem('explore_state', JSON.stringify(state));
    }
  }, [activeMainTab, activeFilter, searchQuery]);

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
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const filters = useMemo(() => activeMainTab === 'frames' 
    ? ['전체', '이벤트', '밈', '감성', '귀여움', '개그']
    : ['전체', '밈', '텍스트', '말풍선', '꽃', '하트', '별', '음식', '리본', '기타']
  , [activeMainTab]);

  React.useEffect(() => {
    if (!filters.includes(activeFilter)) {
      setActiveFilter('전체');
    }
  }, [filters, activeFilter]);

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

  const [assets, setAssets] = useState<any[]>([]);
  const [frames, setFrames] = useState<any[]>([]);

  React.useEffect(() => {
    const qs = new URLSearchParams();

    if (activeMainTab === 'frames') {
      let endpoint = '/api/v1/frames';
      if (debouncedSearchQuery) {
        endpoint = '/api/v1/frames/search';
        qs.append('keyword', debouncedSearchQuery);
      } else if (activeFilter !== '전체') {
        endpoint = '/api/v1/frames/tags';
        qs.append('name', activeFilter);
      }
      
      fetchApi<any>(`${endpoint}?${qs.toString()}`)
        .then(response => {
          const data = (response as any)?.content || response;
          if (Array.isArray(data)) {
            setFrames(data);
            if (data.length > 0 && syncLikedFrames) {
              syncLikedFrames(data.filter(f => f.isLiked).map(f => f.id), data.map(f => f.id));
            }
          }
          else {
            console.warn("Frames response is not an array:", response);
            setFrames([]);
          }
        })
        .catch(err => {
          console.error("Failed to fetch frames:", err);
          setFrames([]);
        });
    } else {
      let endpoint = '/api/v1/assets';
      if (activeFilter !== '전체') {
        endpoint = '/api/v1/assets/tags';
        qs.append('name', activeFilter);
      }
      
      // 스티커는 검색 API가 아직 없으므로 keyword는 일단 무시되거나 추후 확장을 위해 전달
      if (debouncedSearchQuery) qs.append('keyword', debouncedSearchQuery);

      fetchApi<any>(`${endpoint}?${qs.toString()}`)
        .then(response => {
          const data = (response as any)?.content || response;
          if (Array.isArray(data)) {
            setAssets(data);
            if (data.length > 0 && syncLikedAssets) {
              syncLikedAssets(data.filter(a => a.isLiked).map(a => a.id), data.map(a => a.id));
            }
          }
          else {
            console.warn("Assets response is not an array:", response);
            setAssets([]);
          }
        })
        .catch(err => {
          console.error("Failed to fetch assets:", err);
          setAssets([]);
        });
    }
  }, [activeMainTab, activeFilter, debouncedSearchQuery]);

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
                onClick={() => setActiveMainTab('frames')}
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
                onClick={() => setActiveMainTab('stickers')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all relative z-10",
                  activeMainTab === 'stickers' ? "text-cotton-pink" : "text-gray-400"
                )}
              >
                {activeMainTab === 'stickers' && (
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
              {activeMainTab === 'stickers' && (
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
                onClick={() => setActiveFilter(filter)}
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
          {activeMainTab === 'stickers' ? (
            <div className="grid grid-cols-3 gap-4 py-4">
              {assets.map(asset => {
                const isSaved = savedStickerIds.includes(asset.id);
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
                          onClick={() => onToggleSaveSticker(asset.id)}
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
              {assets.length === 0 && (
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
              {frames.length === 0 && (
                <div className="col-span-2 py-20 text-center text-gray-400 font-bold">
                  프레임을 찾을 수 없어요.
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
