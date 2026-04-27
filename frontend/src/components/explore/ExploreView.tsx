import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Search, Heart, Image as ImageIcon, Sticker, X, Plus } from 'lucide-react';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { PUBLIC_STICKERS } from '@/lib/mockData';
import { ALL_FRAMES, FrameCard, FrameDetailModal } from '../home/HomeView';
import { cn } from '@/lib/utils';

interface ExploreViewProps {
  savedStickerIds: string[];
  onToggleSaveSticker: (id: string) => void;
  onUseFrame: (frame: any) => void;
  likedFrames: number[];
  toggleLike: (id: number, e?: React.MouseEvent) => void;
  onStartEditor?: (initialAction?: 'sticker-upload' | null) => void;
}

export default function ExploreView({ 
  savedStickerIds, 
  onToggleSaveSticker, 
  onStartEditor,
  onUseFrame,
  likedFrames,
  toggleLike,
  initialCategory
}: ExploreViewProps & { initialCategory?: string | null }) {
  const [activeMainTab, setActiveMainTab] = useState<'frames' | 'stickers'>('frames');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialCategory || '전체');
  const [selectedFrame, setSelectedFrame] = useState<any>(null);

  React.useEffect(() => {
    setActiveMainTab('frames');
    if (initialCategory) {
      setActiveFilter(initialCategory);
    } else {
      setActiveFilter('전체');
    }
  }, [initialCategory]);

  const filters = ['전체', '기본', '유저', '너굴', '핑크', '파랑', '러블리', '시크', '감성', '빈티지', '봄', '네컷'];

  const filteredStickers = PUBLIC_STICKERS.filter(sticker => {
    const matchesSearch = sticker.author.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         sticker.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesFilter = activeFilter === '전체' || sticker.tags.includes(activeFilter);
    return matchesSearch && matchesFilter;
  });

  const categoryMap: Record<string, string> = {
    '기본': '러블리',
    '너굴': '시크',
    '핑크': '러블리',
    '파랑': '빈티지',
    '러블리': '러블리',
    '시크': '시크',
    '감성': '감성',
    '빈티지': '빈티지',
    '봄': '봄',
    '네컷': '네컷'
  };

  const filteredFrames = useMemo(() => {
    let frames = ALL_FRAMES;
    if (activeFilter !== '전체') {
      const targetTag = categoryMap[activeFilter];
      if (targetTag) {
        frames = frames.filter(f => f.tag === targetTag);
      }
    }
    if (searchQuery) {
      frames = frames.filter(f => 
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        f.creator.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return frames;
  }, [searchQuery, activeFilter]);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      {/* 상단 앱바 */}
      <header className="flex justify-between items-center px-5 py-3 bg-bg-main z-10 shrink-0">
        <h1 className="text-[22px] font-black tracking-tight">
          <span className="text-raccoon-dark">포</span>
          <span className="text-cotton-pink">솜</span>
        </h1>
        <img 
          src="/logo.png" 
          alt="logo" 
          className="w-8 h-8 object-contain" 
        />
      </header>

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
              {activeMainTab === 'stickers' && (
                <button 
                  onClick={() => onStartEditor?.('sticker-upload')}
                  className="w-12 h-12 flex items-center justify-center bg-cotton-pink text-white rounded-2xl active:scale-95 transition-all shadow-md shrink-0"
                  aria-label="스티커 만들기"
                >
                  <Plus size={24} />
                </button>
              )}
            </div>
          </div>
          
          <div className="flex gap-2 overflow-x-auto pb-4 px-6 no-scrollbar touch-pan-x">
            {filters.map(filter => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={cn(
                  "px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shadow-sm border border-transparent",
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

        <ScrollArea className="flex-1 px-6 pb-24">
          {activeMainTab === 'stickers' ? (
            <div className="grid grid-cols-3 gap-4 py-4">
              {filteredStickers.map(sticker => {
                const isSaved = savedStickerIds.includes(sticker.id);
                return (
                  <div key={sticker.id} className="relative group">
                    <div className="aspect-square bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex items-center justify-center transition-all">
                      <img src={sticker.url} alt="sticker" className="w-full h-full object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
                    </div>
                    <div className="mt-2 px-1">
                      <div className="flex justify-between items-start gap-1">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-[11px] font-bold text-raccoon-dark truncate">{sticker.tags[0] || '스티커'}</h4>
                          <p className="text-[9px] font-bold text-gray-400 truncate tracking-tight">@{sticker.author}</p>
                        </div>
                        <button 
                          onClick={() => onToggleSaveSticker(sticker.id)}
                          className="p-1 -mr-1 rounded-full transition-colors shrink-0"
                        >
                          <Heart 
                            size={12} 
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
              {filteredStickers.length === 0 && (
                <div className="col-span-3 py-20 text-center text-gray-400 font-bold">
                  스티커를 찾을 수 없어요.
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 py-4">
              {filteredFrames.map((frame) => (
                <FrameCard 
                  key={frame.id} 
                  frame={frame} 
                  onClick={() => setSelectedFrame(frame)} 
                  liked={likedFrames.includes(frame.id)} 
                  onLike={toggleLike} 
                />
              ))}
              {filteredFrames.length === 0 && (
                <div className="col-span-2 py-20 text-center text-gray-400 font-bold">
                  프레임을 찾을 수 없어요.
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      <FrameDetailModal 
        selectedFrame={selectedFrame} 
        setSelectedFrame={setSelectedFrame} 
        likedFrames={likedFrames} 
        toggleLike={toggleLike} 
        onUseFrame={onUseFrame} 
      />
    </div>
  );
}
