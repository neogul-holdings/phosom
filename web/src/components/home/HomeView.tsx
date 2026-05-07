import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Heart, Sparkle, Sparkles } from 'lucide-react';
import { AppHeader } from '../common/AppHeader';
import { exploreStorage } from '@/utils/storage/exploreStorage';

export default function HomeView({
  onStartEditor,
  onUseFrame,
  onExplore,
  onLogoClick,
  syncLikedFrames
}: {
  onStartEditor: () => void,
  onUseFrame: (frame: any) => void,
  onExplore: (category: string) => void,
  onLogoClick?: () => void,
  likedFrames: number[],
  toggleLike: (id: number, e?: React.MouseEvent) => void,
  syncLikedFrames?: (likedIds: number[], allIds: number[]) => void
}) {
  const [currentBanner, setCurrentBanner] = useState(0);
  const scrollRef = React.useRef<HTMLDivElement>(null);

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
  const [banners, setBanners] = useState<any[]>([]);
  const [frames, setFrames] = useState<any[]>([]);

  useEffect(() => {
    fetchApi<any>('/banners')
      .then(response => {
        const data = response?.content || response?.data || response;
        if (Array.isArray(data)) setBanners(data);
        else console.warn("Banners response is not an array:", response);
      })
      .catch(err => console.error("Failed to fetch banners", err));

    fetchApi<any>('/frames')
      .then(response => {
        const data = response?.content || response?.data || response;
        if (Array.isArray(data)) {
          setFrames(data);
          if (data.length > 0 && syncLikedFrames) {
            syncLikedFrames(data.filter((f: any) => f.isLiked).map((f: any) => f.id), data.map((f: any) => f.id));
          }
        }
        else console.warn("Frames response is not an array:", response);
      })
      .catch(err => console.error("Failed to fetch frames", err));
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBanner((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [banners.length, currentBanner]);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      {/* 상단 앱바 */}
      <AppHeader onLogoClick={onLogoClick} className="justify-between z-10 shrink-0" />

      <div
        ref={scrollRef}
        onScroll={(e) => sessionStorage.setItem('home_scroll', e.currentTarget.scrollTop.toString())}
        className="flex-1 overflow-y-auto scrollbar-hide flex flex-col"
      >
        <div className="flex flex-col gap-2 flex-1 pb-6">
          {/* 인사말 */}
          <section className="px-5 py-3 flex gap-1 shrink-0">
            <span className="text-[15px] text-cotton-pink font-semibold">안녕하세요, </span>
            <span className="text-[15px] text-raccoon-dark font-black">오늘도 찰칵! 📸</span>
          </section>

          {/* 배너 섹션 */}
          <section className="mt-2 shrink-0">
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
                    
                    // 드래그 거리와 속도의 방향이 일치하거나, 속도가 아주 빠를 때만 이동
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
                  {banners.map((banner, index) => (
                    <BannerCard key={banner.id} item={banner} index={index} onClick={() => onExplore('전체')} />
                  ))}
                </motion.div>
              </div>

              <div className="flex justify-center gap-1.5 mt-3">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentBanner(idx)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-cotton-pink focus-visible:ring-offset-2",
                      currentBanner === idx ? "w-[18px] bg-cotton-pink" : "w-1.5 bg-cotton-blue/40"
                    )}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 마스코트 섹션 */}
          <section className="mt-8 flex-1 flex flex-col justify-center items-center min-h-[260px] pb-8">
            <motion.div
              className="flex flex-col items-center cursor-pointer"
              onClick={() => {
                exploreStorage.clear();
                onExplore('전체');
              }}
              whileTap={{ scale: 0.95 }}
            >
              <div className="relative w-[180px] h-[180px] flex items-center justify-center">
                <div className="w-[140px] h-[140px] rounded-full bg-surface/50 blur-3xl absolute" />

                {/* Sparkle effects */}
                <motion.div
                  animate={{
                    scale: [0, 1.2, 0],
                    opacity: [0, 1, 0],
                    rotate: [0, 45, 90]
                  }}
                  transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                  className="absolute top-2 right-4 text-cotton-pink"
                >
                  <Sparkle size={20} fill="currentColor" />
                </motion.div>
                <motion.div
                  animate={{
                    scale: [0, 1, 0],
                    opacity: [0, 1, 0],
                    rotate: [0, -45, -90]
                  }}
                  transition={{ duration: 1.5, repeat: Infinity, delay: 1.2 }}
                  className="absolute bottom-8 left-2 text-cotton-blue"
                >
                  <Sparkle size={14} fill="currentColor" />
                </motion.div>
                <motion.div
                  animate={{
                    scale: [0, 1, 0],
                    opacity: [0, 0.8, 0],
                  }}
                  transition={{ duration: 2.5, repeat: Infinity, delay: 0 }}
                  className="absolute top-10 left-4 text-yellow-400"
                >
                  <Sparkles size={18} />
                </motion.div>

                <motion.img
                  src="/phosom_mascot.png"
                  alt="mascot"
                  animate={{
                    y: [0, -6, 0],
                    rotate: [0, 2, -2, 0]
                  }}
                  transition={{
                    y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                    rotate: { duration: 4, repeat: Infinity, ease: "easeInOut" },
                  }}
                  className="relative w-[150px] h-[150px] object-contain drop-shadow-2xl"
                />
              </div>
              <div className="flex flex-col items-center mt-2">
                <div className="px-6 py-3.5 bg-cotton-pink rounded-full shadow-[0_8px_30px_rgba(232,96,60,0.3)] hover:bg-cotton-pink/90 transition-colors">
                  <p className="text-[16px] font-black text-white px-2">사진 찍으러 가볼까요? ✨</p>
                </div>
              </div>
            </motion.div>
          </section>
        </div>
      </div>
    </div>
  );
}

const BannerCard: React.FC<{ item: any, index: number, onClick: () => void }> = ({ item, index, onClick }) => {
  const fallbackTexts = [
    { tag: "HOT", title: "친구 프레임으로\n네컷 찍어봤어? 📸" },
    { tag: "TREND", title: "요즘 유행하는\n밈 프레임 😆" },
    { tag: "NEW", title: "스티커로\n사진 꾸미기 ✨" }
  ];
  const textInfo = fallbackTexts[index % fallbackTexts.length];

  return (
    <div
      onClick={() => {
        if (item.linkUrl) window.location.href = item.linkUrl;
        else {
          exploreStorage.clear();
          onClick();
        }
      }}
      className="min-w-full h-[170px] rounded-[20px] p-[18px] flex justify-between items-end cursor-pointer relative overflow-hidden shrink-0"
      style={{ background: item.gradient || '#fcd5c8' }}
    >
      {item.imageUrl && (
        <>
          <img src={item.imageUrl} alt="banner" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </>
      )}

      <div className="flex flex-col gap-2 z-10">
        <div className="px-2.5 py-1 bg-white/25 backdrop-blur-md rounded-[20px] w-fit">
          <span className="text-[11px] font-bold text-white">{item.tag || textInfo.tag}</span>
        </div>
        <h3 className="text-[18px] font-black text-white whitespace-pre-line leading-[1.3] drop-shadow-md text-left">{item.title || textInfo.title}</h3>
      </div>
    </div>
  );
};

export function FrameCard({ frame, liked, onToggleLike, onClick }: { frame: any, liked: boolean, onToggleLike: (e: React.MouseEvent) => void, onClick: () => void }) {
  return (
    <motion.div
      className="group cursor-pointer"
      onClick={onClick}
    >
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden cotton-shadow bg-white">
        <img
          src={frame.imageUrl || frame.thumbnailUrl || frame.image}
          alt={frame.title || frame.name}
          className="w-full h-full object-contain transition-transform duration-500"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex flex-col justify-end p-4">
          <div className="flex justify-end items-center text-white">
            <div
              className="flex items-center justify-center cursor-pointer shrink-0 p-3 -m-3"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(e);
              }}
            >
              <Heart
                size={22}
                fill={liked ? "#E8603C" : "none"}
                className={cn("transition-colors", liked ? "text-cotton-pink" : "text-white")}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 px-2 space-y-0.5">
        <h3 className="text-sm font-bold text-raccoon-dark truncate">{frame.title || frame.name}</h3>
        <p className="text-[11px] text-gray-400 font-bold truncate">@{frame.creatorNickname || frame.owner?.name || frame.creator}</p>
      </div>
    </motion.div>
  );
}


