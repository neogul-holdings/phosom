import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Heart, Sparkle, Sparkles } from 'lucide-react';
import { AppHeader } from '../common/AppHeader';
import { exploreStorage } from '@/utils/storage/exploreStorage';

export default function HomeView({
  onStartEditor,
  onUseFrame,
  onViewFrameDetail,
  onViewAssetDetail,
  onExplore,
  onLogoClick,
  syncLikedFrames,
  toggleLike,
  likedFrames
}: {
  onStartEditor: () => void,
  onUseFrame: (frame: any) => void,
  onViewFrameDetail: (id: number, shareId: string) => void,
  onViewAssetDetail: (id: number, uuid: string) => void,
  onExplore: (category: string) => void,
  onLogoClick?: () => void,
  likedFrames: number[],
  toggleLike: (id: number, e?: React.MouseEvent) => void,
  syncLikedFrames?: (likedIds: number[], allIds: number[]) => void
}) {
  const [currentBanner, setCurrentBanner] = useState(0);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Banners Query
  const { data: banners = [] } = useQuery({
    queryKey: ['banners'],
    queryFn: async () => {
      const res = await fetchApi<any>('/banners');
      return res?.content || res?.data || res || [];
    }
  });

  // Trending Frames (By Like Count)
  const { data: trendingFrames = [], isLoading: isTrendingLoading } = useQuery({
    queryKey: ['frames', 'trending'],
    queryFn: async () => {
      const res = await fetchApi<any>('/frames?sort=likeCount,desc&size=10');
      const data = res?.content || res?.data || res || [];
      if (syncLikedFrames && Array.isArray(data)) {
        syncLikedFrames(data.filter((f: any) => f.isLiked).map((f: any) => f.id), data.map((f: any) => f.id));
      }
      return data;
    }
  });

  // New Frames (By Created At)
  const { data: newFrames = [], isLoading: isNewLoading } = useQuery({
    queryKey: ['frames', 'new'],
    queryFn: async () => {
      const res = await fetchApi<any>('/frames?sort=createdAt,desc&size=10');
      const data = res?.content || res?.data || res || [];
      if (syncLikedFrames && Array.isArray(data)) {
        syncLikedFrames(data.filter((f: any) => f.isLiked).map((f: any) => f.id), data.map((f: any) => f.id));
      }
      return data;
    }
  });

  // Popular Assets (By Like Count)
  const { data: popularAssets = [], isLoading: isAssetsLoading } = useQuery({
    queryKey: ['assets', 'popular'],
    queryFn: async () => {
      const res = await fetchApi<any>('/assets?sort=likeCount,desc&size=10');
      return res?.content || res?.data || res || [];
    }
  });

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBanner((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [banners.length, currentBanner]);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('home_scroll');
      if (saved) {
        setTimeout(() => {
          if (scrollRef.current) scrollRef.current.scrollTop = parseInt(saved, 10);
        }, 50);
      }
    }
  }, []);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      {/* 상단 앱바 */}
      <AppHeader onLogoClick={onLogoClick} className="justify-between z-10 shrink-0" />

      <div
        ref={scrollRef}
        onScroll={(e) => sessionStorage.setItem('home_scroll', e.currentTarget.scrollTop.toString())}
        className="flex-1 overflow-y-auto scrollbar-hide flex flex-col"
      >
        <div className="flex flex-col gap-8 flex-1 pb-6">
          {/* 인사말 */}
          <section className="px-5 pt-3 flex gap-1 shrink-0">
            <span className="text-[15px] text-cotton-pink font-semibold">안녕하세요, </span>
            <span className="text-[15px] text-raccoon-dark font-black">오늘도 찰칵! 📸</span>
          </section>

          {/* 배너 섹션 */}
          <section className="shrink-0">
            <div className="relative overflow-hidden px-5">
              <div className="flex gap-3 overflow-hidden">
                <motion.div
                  className="flex gap-3 w-full"
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, info) => {
                    const offset = info.offset.x;
                    const velocity = info.velocity.x;

                    if (offset < -50 && velocity <= 0) {
                      if (currentBanner < banners.length - 1) setCurrentBanner(prev => prev + 1);
                    } else if (offset > 50 && velocity >= 0) {
                      if (currentBanner > 0) setCurrentBanner(prev => prev - 1);
                    } else if (Math.abs(velocity) > 500) {
                      if (velocity < 0 && currentBanner < banners.length - 1) {
                        setCurrentBanner(prev => prev + 1);
                      } else if (velocity > 0 && currentBanner > 0) {
                        setCurrentBanner(prev => prev - 1);
                      }
                    }
                  }}
                  animate={{ x: `calc(-${currentBanner * 100}% - ${currentBanner * 12}px)` }}
                  transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
                >
                  {banners.length > 0 ? banners.map((banner, index) => (
                    <BannerCard
                      key={banner.id}
                      item={banner}
                      index={index}
                      onClick={() => {
                        exploreStorage.setTabHint('frames', '전체');
                        onExplore('전체');
                      }}
                    />
                  )) : (
                    <div className="min-w-full h-[170px] rounded-[20px] bg-white/50 animate-pulse" />
                  )}
                </motion.div>
              </div>

              <div className="flex justify-center gap-1.5 mt-3">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentBanner(idx)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300 focus:outline-none",
                      currentBanner === idx ? "w-[18px] bg-cotton-pink" : "w-1.5 bg-cotton-blue/40"
                    )}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 인기 프레임 섹션 */}
          <HomeSection
            title="요즘 뜨는 프레임 🔥"
            onMore={() => {
              exploreStorage.setTabHint('frames', '전체');
              onExplore('전체');
            }}
          >
            {isTrendingLoading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="w-[140px] h-[180px] shrink-0 first:ml-5 last:mr-5 bg-white/50 animate-pulse rounded-[24px]" />
              ))
            ) : trendingFrames.map((frame: any) => (
              <div key={frame.id} className="w-[140px] shrink-0 first:ml-5 last:mr-5">
                <FrameCard
                  frame={frame}
                  liked={likedFrames.includes(frame.id)}
                  onToggleLike={(e) => toggleLike(frame.id, e)}
                  onClick={() => onViewFrameDetail(frame.id, frame.shareId)}
                />
              </div>
            ))}
          </HomeSection>

          {/* 마스코트 퀵 액션 */}
          <section className="px-5">
            <motion.div
              className="relative h-32 rounded-[24px] bg-gradient-to-br from-cotton-blue/10 to-cotton-pink/10 border border-white/40 overflow-hidden cursor-pointer flex items-center p-6"
              onClick={onStartEditor}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex-1 z-10">
                <h3 className="text-[17px] font-black text-raccoon-dark leading-tight">나만의 특별한 네컷,<br />지금 바로 만들어보세요!</h3>
                <p className="text-[12px] text-raccoon-dark/60 font-bold mt-1">제작 시작하기 →</p>
              </div>
              <motion.img
                src="/phosom_mascot.png"
                alt="mascot"
                animate={{
                  y: [0, -4, 0],
                  rotate: [0, 5, 0]
                }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-24 h-24 object-contain"
              />
            </motion.div>
          </section>

          {/* 신규 프레임 섹션 */}
          <HomeSection
            title="방금 올라온 신작 ✨"
            onMore={() => {
              exploreStorage.setTabHint('frames', '전체');
              onExplore('전체');
            }}
          >
            {isNewLoading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="w-[140px] h-[180px] shrink-0 first:ml-5 last:mr-5 bg-white/50 animate-pulse rounded-[24px]" />
              ))
            ) : newFrames.map((frame: any) => (
              <div key={`new-${frame.id}`} className="w-[140px] shrink-0 first:ml-5 last:mr-5">
                <FrameCard
                  frame={frame}
                  liked={likedFrames.includes(frame.id)}
                  onToggleLike={(e) => toggleLike(frame.id, e)}
                  onClick={() => onViewFrameDetail(frame.id, frame.shareId)}
                />
              </div>
            ))}
          </HomeSection>

          {/* 인기 스티커 섹션 */}
          <HomeSection
            title="인기 급상승 스티커 ❤️"
            onMore={() => {
              exploreStorage.setTabHint('assets', '전체');
              onExplore('전체');
            }}
          >
            {isAssetsLoading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="w-[100px] h-[100px] shrink-0 first:ml-5 last:mr-5 bg-white/50 animate-pulse rounded-[20px]" />
              ))
            ) : popularAssets.map((asset: any) => (
              <div key={asset.id} className="w-[100px] shrink-0 first:ml-5 last:mr-5">
                <AssetCard
                  asset={asset}
                  onClick={() => onViewAssetDetail(asset.id, asset.fileUuid)}
                />
              </div>
            ))}
          </HomeSection>

          {/* 푸터 문구 */}
          <section className="px-5 py-4 flex flex-col items-center gap-2 opacity-30">
            <p className="text-[12px] font-bold text-raccoon-dark">© 2026 PHOSOM. All rights reserved.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

function HomeSection({ title, children, onMore }: { title: string, children: React.ReactNode, onMore?: () => void }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="px-5 flex justify-between items-end">
        <h2 className="text-[18px] font-black text-raccoon-dark">{title}</h2>
        {onMore && (
          <button
            onClick={onMore}
            className="text-[12px] font-bold text-cotton-pink hover:underline"
          >
            더보기
          </button>
        )}
      </div>
      <div className="flex overflow-x-auto scrollbar-hide gap-3 pb-2">
        {children}
      </div>
    </section>
  );
}

const BannerCard: React.FC<{ item: any, index: number, onClick: () => void }> = ({ item, index, onClick }) => {
  const fallbackTexts = [
    { tag: "HOT", title: "친구 프레임으로\n네컷 찍어봤어? 📸", gradient: "linear-gradient(135deg, #FFB4A2 0%, #E8603C 100%)" },
    { tag: "TREND", title: "요즘 유행하는\n밈 프레임 😆", gradient: "linear-gradient(135deg, #BDE0FE 0%, #A2D2FF 100%)" },
    { tag: "NEW", title: "스티커로\n사진 꾸미기 ✨", gradient: "linear-gradient(135deg, #FFC8DD 0%, #FFAFCC 100%)" }
  ];
  const textInfo = fallbackTexts[index % fallbackTexts.length];

  return (
    <motion.div
      whileTap={{ scale: 0.98 }}
      onClick={() => {
        if (item.linkUrl) window.location.href = item.linkUrl;
        else {
          exploreStorage.clear();
          onClick();
        }
      }}
      className="min-w-full h-[170px] rounded-[24px] p-6 flex justify-between items-end cursor-pointer relative overflow-hidden shrink-0 border border-white/20"
      style={{ background: item.gradient || textInfo.gradient }}
    >
      {item.imageUrl && (
        <>
          <img src={item.imageUrl} alt="banner" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        </>
      )}

      <div className="flex flex-col gap-2 z-10">
        <div className="px-3 py-1 bg-white/30 backdrop-blur-md rounded-full w-fit">
          <span className="text-[10px] font-black text-white tracking-wider">{item.tag || textInfo.tag}</span>
        </div>
        <h3 className="text-[20px] font-black text-white whitespace-pre-line leading-[1.2] drop-shadow-lg text-left">{item.title || textInfo.title}</h3>
      </div>
    </motion.div>
  );
};

export function AssetCard({ asset, onClick }: { asset: any, onClick: () => void }) {
  return (
    <motion.div
      className="flex flex-col gap-2 cursor-pointer"
      onClick={onClick}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
    >
      <div className="aspect-square rounded-[20px] bg-white border border-cotton-blue/10 overflow-hidden flex items-center justify-center p-3 shadow-sm relative group">
        <img
          src={asset.imageUrl}
          alt={asset.title}
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
        />
      </div>
      <p className="text-[11px] font-bold text-raccoon-dark text-center truncate px-1">{asset.title}</p>
    </motion.div>
  );
}

export function FrameCard({
  frame,
  liked,
  onToggleLike,
  onClick,
  showLike = false,
  showCount = true
}: {
  frame: any,
  liked: boolean,
  onToggleLike?: (e: React.MouseEvent) => void,
  onClick: () => void,
  showLike?: boolean,
  showCount?: boolean
}) {
  return (
    <motion.div
      className="group cursor-pointer"
      onClick={onClick}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 400, damping: 17 }}
    >
      <div className="relative aspect-[3/4] rounded-[24px] overflow-hidden bg-white border border-cotton-blue/5 shadow-sm">
        <img
          src={frame.imageUrl || frame.thumbnailUrl || frame.image}
          alt={frame.title || frame.name}
          className="w-full h-full object-contain"
          referrerPolicy="no-referrer"
        />

        {showLike && (
          <div className="absolute top-3 right-3 flex flex-col items-center gap-0.5 z-10">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike?.(e);
              }}
              className={cn(
                "p-2 rounded-full border shadow-sm transition-all active:scale-90",
                liked 
                  ? "bg-cotton-pink border-cotton-pink text-white" 
                  : "bg-white/80 backdrop-blur-md border-white/50 text-gray-400"
              )}
            >
              <Heart
                size={14}
                fill={liked ? "currentColor" : "none"}
              />
            </button>
            {showCount && (
              <span className="text-[9px] font-black text-raccoon-dark drop-shadow-sm bg-white/50 px-1.5 rounded-full backdrop-blur-sm">
                {frame.likeCount || 0}
              </span>
            )}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <div className="mt-3 px-1">
        <h3 className="text-[13px] font-black text-raccoon-dark truncate leading-tight">{frame.title || frame.name}</h3>
        <p className="text-[10px] text-raccoon-dark/40 font-bold truncate">@{frame.creatorNickname || '알 수 없음'}</p>
      </div>
    </motion.div>
  );
}
