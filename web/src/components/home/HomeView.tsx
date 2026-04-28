import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ChevronRight, Heart, X, Instagram, Camera, Sparkle, Sparkles } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

// =============================================
// 데이터 모델
// =============================================
interface BannerItem {
  id: number;
  tag: string;
  title: string;
  emoji: string;
  gradient: string;
}

const BANNER_LIST: BannerItem[] = [
  { id: 1, tag: "NEW", title: "어떤 사진\n찍어볼까요? ✨", emoji: "✨", gradient: "linear-gradient(135deg, #f5a58a 0%, #E8603C 100%)" },
  { id: 2, tag: "HOT", title: "프레임\n구경할까요? 🌸", emoji: "🌸", gradient: "linear-gradient(135deg, #fcd5c8 0%, #f5a58a 100%)" },
  { id: 3, tag: "DARK", title: "나만의 감성\n찾아보기 🖤", emoji: "🖤", gradient: "linear-gradient(135deg, #C04A28 0%, #2C2C2A 100%)" },
];

const TAGS = ['전체', '인기', '신상', '러블리', '시크', '빈티지', '감성'];

export const ALL_FRAMES = [
  { 
    id: 11, 
    name: 'SAMSUNG Special', 
    creator: 'SAMSUNG', 
    instagram: '@samsungkorea', 
    likes: '9.9k', 
    image: 'https://picsum.photos/seed/samsung/300/400',
    overlayImage: 'https://picsum.photos/seed/samsungframe/300/400',
    tag: '신상', 
    description: '삼성과 함께하는 특별한 네컷 순간을 기록해보세요.' 
  },
  { id: 1, name: '빈티지 폴라로이드', creator: '너굴대장', instagram: '@raccoon_king', likes: '1.2k', image: 'https://picsum.photos/seed/frame1/300/400', tag: '빈티지', description: '오래된 폴라로이드의 따뜻한 감성을 담았습니다.' },
  { id: 2, name: 'Y2K 감성 스타', creator: '솜사탕킬러', instagram: '@cotton_killer', likes: '850', image: 'https://picsum.photos/seed/frame2/300/400', tag: '시크', description: '2000년대 감성 그대로, 반짝 편집. 별과 함께.' },
  { id: 3, name: '구름 둥둥 프레임', creator: '하늘너굴', instagram: '@sky_raccoon', likes: '2.1k', image: 'https://picsum.photos/seed/frame3/300/400', tag: '러블리', description: '하늘 위를 걷는 듯한 몽글몽글한 구름 프레임.' },
  { id: 4, name: '네온 시티', creator: '밤너굴', instagram: '@night_raccoon', likes: '500', image: 'https://picsum.photos/seed/frame4/300/400', tag: '시크', description: '도시의 밤을 닮은 시크한 네온 프레임.' },
  { id: 5, name: '체리 블라썸', creator: '봄의요정', likes: '3.4k', image: 'https://picsum.photos/seed/frame5/300/400', tag: '러블리', description: '봄바람 휘날리며~ 흩날리는 벚꽃 잎이~' },
  { id: 6, name: '레트로 게임', creator: '도트장인', likes: '920', image: 'https://picsum.photos/seed/frame6/300/400', tag: '빈티지', description: '8비트 감성의 픽셀 아트 프레임입니다.' },
  { id: 7, name: '러블리 하트', creator: '하트뿅뿅', likes: '1.5k', image: 'https://picsum.photos/seed/frame7/300/400', tag: '러블리', description: '사랑스러운 하트가 가득한 프레임.' },
  { id: 8, name: '시크 블랙', creator: '블랙잭', likes: '2.3k', image: 'https://picsum.photos/seed/frame8/300/400', tag: '시크', description: '깔끔하고 시크한 블랙 프레임.' },
  { id: 9, name: '빈티지 페이퍼', creator: '종이학', likes: '1.1k', image: 'https://picsum.photos/seed/frame9/300/400', tag: '빈티지', description: '오래된 종이 질감의 빈티지 프레임.' },
  { id: 10, name: '핑크 클라우드', creator: '핑크구름', likes: '3.1k', image: 'https://picsum.photos/seed/frame10/300/400', tag: '러블리', description: '핑크빛 구름이 둥실둥실.' },
];

export default function HomeView({ 
  onStartEditor, 
  onUseFrame, 
  onExplore,
  onLogoClick,
  likedFrames,
  toggleLike
}: { 
  onStartEditor: () => void, 
  onUseFrame: (frame: any) => void,
  onExplore: (category: string) => void,
  onLogoClick?: () => void,
  likedFrames: number[],
  toggleLike: (id: number, e?: React.MouseEvent) => void
}) {
  const [currentBanner, setCurrentBanner] = useState(0);
  const [banners, setBanners] = useState<any[]>(BANNER_LIST);
  const [frames, setFrames] = useState<any[]>([]);

  useEffect(() => {
    fetchApi<any>('/api/v1/banners')
      .then(response => {
        const data = response?.data || response;
        if (Array.isArray(data)) setBanners(data);
        else console.warn("Banners response is not an array:", response);
      })
      .catch(err => console.error("Failed to fetch banners", err));

    fetchApi<any>('/api/v1/frames')
      .then(response => {
        const data = response?.data || response;
        if (Array.isArray(data)) setFrames(data);
        else console.warn("Frames response is not an array:", response);
      })
      .catch(err => console.error("Failed to fetch frames", err));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentBanner((prev) => (prev + 1) % Math.max(1, banners.length));
    }, 4000);
    return () => clearInterval(timer);
  }, [banners.length]);

  return (
    <div className="h-full flex flex-col bg-bg-main">
      {/* 상단 앱바 */}
      <header className="flex justify-between items-center px-5 py-3 bg-bg-main z-10">
        <h1 className="text-[22px] font-black tracking-tight cursor-pointer" onClick={onLogoClick}>
          <span className="text-raccoon-dark">포</span>
          <span className="text-cotton-pink">솜</span>
        </h1>
        <img 
          src="/logo.png" 
          alt="logo" 
          className="w-8 h-8 object-contain" 
        />
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-hide flex flex-col">
        <div className="flex flex-col gap-2 flex-1 pb-6">
          {/* 인사말 */}
          <section className="px-5 py-3 flex gap-1 shrink-0">
            <span className="text-[15px] text-cotton-pink font-semibold">안녕하세요, </span>
            <span className="text-[15px] text-raccoon-dark font-black">오늘도 찰칵! 📸</span>
          </section>

          {/* 배너 섹션 */}
          <section className="mt-2 shrink-0">
            <p className="px-5 mb-2.5 text-[12px] font-bold text-sub-text">프레임 둘러보기</p>
            <div className="relative overflow-hidden px-5">
              <div className="flex gap-3 overflow-hidden">
                <motion.div 
                  className="flex gap-3 w-full"
                  animate={{ x: `calc(-${currentBanner * 100}% - ${currentBanner * 12}px)` }}
                  transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
                >
                  {banners.map((banner, index) => (
                    <BannerCard key={banner.id} item={banner} index={index} onClick={() => onExplore('전체')} />
                  ))}
                </motion.div>
              </div>
              
              {/* 도트 인디케이터 */}
              <div className="flex justify-center gap-1.5 mt-3">
                {banners.map((_, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300",
                      currentBanner === idx ? "w-[18px] bg-cotton-pink" : "w-1.5 bg-cotton-blue"
                    )}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 마스코트 섹션 */}
          <section className="mt-6 flex-1 flex flex-col justify-center items-center min-h-[220px] pb-6">
            <motion.div 
              className="flex flex-col items-center cursor-pointer"
              onClick={() => onExplore('전체')}
              whileTap={{ scale: 0.95 }}
            >
              <div className="relative w-[130px] h-[130px] flex items-center justify-center">
                <div className="w-[100px] h-[100px] rounded-full bg-surface/50 blur-2xl absolute" />
                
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
                  <Sparkle size={16} fill="currentColor" />
                </motion.div>
                <motion.div
                  animate={{ 
                    scale: [0, 1, 0],
                    opacity: [0, 1, 0],
                    rotate: [0, -45, -90]
                  }}
                  transition={{ duration: 1.5, repeat: Infinity, delay: 1.2 }}
                  className="absolute bottom-6 left-2 text-cotton-blue"
                >
                  <Sparkle size={12} fill="currentColor" />
                </motion.div>
                <motion.div
                  animate={{ 
                    scale: [0, 1, 0],
                    opacity: [0, 0.8, 0],
                  }}
                  transition={{ duration: 2.5, repeat: Infinity, delay: 0 }}
                  className="absolute top-8 left-4 text-yellow-400"
                >
                  <Sparkles size={14} />
                </motion.div>

                <motion.img 
                  src="/phosom_mascot.png" 
                  alt="mascot" 
                  animate={{ 
                    y: [0, -4, 0],
                    rotate: [0, 1, -1, 0]
                  }}
                  transition={{ 
                    y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                    rotate: { duration: 4, repeat: Infinity, ease: "easeInOut" },
                  }}
                  className="relative w-[110px] h-[110px] object-contain drop-shadow-2xl"
                />
              </div>
              <div className="flex flex-col items-center -mt-2">
                <div className="px-[18px] py-2 bg-cotton-pink rounded-[20px] shadow-lg">
                  <p className="text-[13px] font-bold text-white">사진 찍으러 가볼까요? ✨</p>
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
    { tag: "HOT", title: "이 프레임\n어떠세요? 📸" },
    { tag: "EVENT", title: "5월 가정의 달\n스페셜 프레임 👨‍👩‍👧‍👦" },
    { tag: "NEW", title: "요즘 뜨는\n최신 에셋 모음 ✨" }
  ];
  const textInfo = fallbackTexts[index % fallbackTexts.length];

  return (
    <div 
      onClick={() => {
        if (item.linkUrl) window.location.href = item.linkUrl;
        else onClick();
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
        <div className="px-2.5 py-1 bg-white/25 backdrop-blur-md rounded-[20px] w-fit border border-white/20">
          <span className="text-[11px] font-bold text-white shadow-sm">{item.tag || textInfo.tag}</span>
        </div>
        <h3 className="text-[18px] font-black text-white whitespace-pre-line leading-[1.3] drop-shadow-md text-left">{item.title || textInfo.title}</h3>
      </div>
      
      <div className="w-20 h-[120px] bg-white/15 backdrop-blur-sm rounded-[10px] p-1.5 flex flex-col gap-[3px] z-10 border border-white/10">
        <div className="flex gap-[3px] flex-1">
          <div className="flex-1 bg-white/35 rounded-[3px]" />
          <div className="flex-1 bg-white/35 rounded-[3px]" />
        </div>
        <div className="flex gap-[3px] flex-1">
          <div className="flex-1 bg-white/35 rounded-[3px]" />
          <div className="flex-1 bg-white/35 rounded-[3px]" />
        </div>
      </div>
    </div>
  );
};

export function FrameCard({ frame, onClick, liked, onLike }: any) {
  return (
    <div
      className="group cursor-pointer"
      onClick={onClick}
    >
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden cotton-shadow bg-white">
        <img 
          src={frame.imageUrl || frame.thumbnailUrl || frame.image} 
          alt={frame.title || frame.name} 
          className="w-full h-full object-cover transition-transform duration-500"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex flex-col justify-end p-4">
          <div className="flex justify-end items-center text-white">
            <div 
              className="flex flex-col items-center gap-0.5 cursor-pointer shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onLike(frame.id, e);
              }}
            >
              <Heart 
                size={18} 
                fill={liked ? "#E8603C" : "none"} 
                className={cn("transition-colors", liked ? "text-cotton-pink" : "text-white")} 
              />
              <span className="text-[10px] font-bold drop-shadow-sm">{frame.likeCount ?? frame.likes ?? 0}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 px-2 space-y-0.5">
        <h3 className="text-sm font-bold text-raccoon-dark truncate">{frame.title || frame.name}</h3>
        <p className="text-[11px] text-gray-400 font-bold truncate">@{frame.creatorNickname || frame.owner?.name || frame.creator}</p>
      </div>
    </div>
  );
}

export function FrameDetailModal({ selectedFrame, setSelectedFrame, likedFrames, toggleLike, onUseFrame }: any) {
  return (
    <AnimatePresence>
      {selectedFrame && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedFrame(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-md z-[60]"
          />
          <div className="absolute inset-0 z-[70] flex items-center justify-center p-6 pointer-events-none">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white/70 backdrop-blur-2xl rounded-3xl shadow-2xl p-6 w-full max-w-[320px] border border-white/40 pointer-events-auto relative"
            >
              <button 
                onClick={() => setSelectedFrame(null)}
                className="absolute top-4 right-4 p-2 rounded-full transition-colors text-gray-400 z-10"
              >
                <X size={20} />
              </button>

              <div className="flex flex-col gap-5">
                <div className="w-2/3 mx-auto aspect-[3/4] rounded-2xl overflow-hidden shadow-lg mt-2">
                  <img src={selectedFrame.imageUrl || selectedFrame.thumbnailUrl || selectedFrame.image} alt={selectedFrame.title || selectedFrame.name} className="w-full h-full object-cover" />
                </div>
                <div className="space-y-4 text-center">
                  <div>
                    <h3 className="text-xl font-black text-raccoon-dark leading-tight">{selectedFrame.title || selectedFrame.name}</h3>
                    <div className="flex items-center justify-center gap-1.5 mt-1.5">
                      <span className="text-xs font-bold text-gray-400">{selectedFrame.creatorNickname || selectedFrame.owner?.name || selectedFrame.creator}</span>
                    </div>
                  </div>
                  
                  <p className="text-xs text-gray-500 leading-relaxed font-medium px-2">
                    {selectedFrame.description}
                  </p>

                  <div className="flex items-center justify-center gap-4">
                    <div 
                      className="flex items-center gap-1.5 cursor-pointer group/like"
                      onClick={() => toggleLike(selectedFrame.id)}
                    >
                      <Heart 
                        size={18} 
                        className={cn(
                          "transition-all active:scale-125",
                          likedFrames.includes(selectedFrame.id) ? "text-cotton-pink" : "text-gray-300"
                        )} 
                        fill={likedFrames.includes(selectedFrame.id) ? "#E8603C" : "none"} 
                      />
                      <span className="text-xs font-bold text-raccoon-dark">{selectedFrame.likeCount ?? selectedFrame.likes ?? 0}</span>
                    </div>
                    <Badge variant="secondary" className="bg-white/50 text-gray-400 border-none text-[10px]">{selectedFrame.tag}</Badge>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <Button 
                  onClick={() => onUseFrame(selectedFrame)}
                  className="w-full rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl flex items-center justify-center gap-2 transition-transform"
                >
                  <Camera size={16} />
                  이 프레임으로 촬영
                </Button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
