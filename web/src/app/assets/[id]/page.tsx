"use client";

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ChevronLeft, Heart, Sticker, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { toast } from 'sonner';

export default function AssetDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id;
  const user = useAuthStore(s => s.user);
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const setShowLoginModal = useAuthStore(s => s.setShowLoginModal);
  const toggleLikedAssetStore = useAuthStore(s => s.toggleLikedAsset);

  const [asset, setAsset] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isImageExpanded, setIsImageExpanded] = useState(false);

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      try {
        const res = await fetchApi<any>(`/assets/${id}`);
        const data = res?.data || res;

        // 권한 체크: 비공개(PRIVATE)인 경우 제작자 본인만 접근 가능
        if (data.isPublic === 'PRIVATE') {
          if (!user || user.id !== data.creator?.id) {
            toast.error("접근 권한이 없는 비공개 에셋입니다.");
            router.replace('/');
            return;
          }
        }

        setAsset(data);
        setLoading(false);
      } catch (err) {
        console.error("Failed to load asset details:", err);
        setError(true);
        setLoading(false);
      }
    };

    fetchData();
  }, [id, user, router]);

  if (error) {
    return (
      <div className="flex flex-col h-screen h-dvh max-w-md mx-auto bg-white shadow-2xl relative">
        <div className="flex-1 bg-bg-main flex flex-col items-center justify-center gap-4">
          <p className="text-gray-500 font-bold">에셋 정보를 불러올 수 없습니다.</p>
          <Button onClick={() => router.back()} variant="outline">뒤로가기</Button>
        </div>
      </div>
    );
  }

  const handleBack = () => {
    router.back();
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!asset?.id) return;
    
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    
    const numericId = Number(asset.id);
    const isLiking = !asset.isLiked;
    
    // 낙관적 업데이트: 지역 상태와 전역 상태 모두 즉시 반영
    setAsset((prev: any) => ({
      ...prev,
      isLiked: isLiking,
      likeCount: Math.max(0, (prev.likeCount || 0) + (isLiking ? 1 : -1))
    }));
    toggleLikedAssetStore(numericId);
    
    try {
      if (isLiking) {
        await fetchApi(`/assets/${numericId}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/assets/${numericId}/likes`, { method: 'DELETE' });
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
      // 롤백
      setAsset((prev: any) => ({
        ...prev,
        isLiked: !isLiking,
        likeCount: Math.max(0, (prev.likeCount || 0) + (!isLiking ? 1 : -1))
      }));
      toggleLikedAssetStore(numericId);
      toast.error("처리 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="flex flex-col h-screen h-dvh max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative font-sans">
      <div className="flex-1 relative bg-bg-main overflow-y-auto pb-40">
        {/* App Bar */}
        <header className="sticky top-0 left-0 right-0 z-50 bg-bg-main/80 backdrop-blur-md px-5 h-[60px] flex items-center justify-between">
          <button onClick={handleBack} className="p-2 -ml-2 text-gray-500 hover:text-raccoon-dark transition-colors rounded-full bg-white/50 shadow-sm border border-gray-100 relative z-10">
            <ChevronLeft size={24} />
          </button>

          {/* 포솜 로고 + 타이틀 (중앙 정렬) */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer active:scale-95 transition-transform"
            onClick={() => router.push('/')}
          >
            <div className="relative flex items-center">
              <h1 className="text-[20px] font-display font-black tracking-tight mt-[3px]">
                <span className="text-raccoon-dark">포</span>
                <span className="text-cotton-pink">솜</span>
              </h1>
              <img
                src="/logo.png"
                alt="logo"
                className="absolute left-full top-1/2 -translate-y-1/2 ml-0.5 w-[22px] h-[22px] object-contain mt-0.5"
              />
            </div>
          </div>

          <div className="w-10 relative z-10" />
        </header>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center px-6 pt-4 space-y-6"
        >
          {/* Asset Image Area */}
          <div 
            className="w-full max-w-[280px] aspect-square bg-white rounded-[40px] p-8 shadow-xl shadow-gray-200/50 border border-gray-100 relative overflow-hidden flex items-center justify-center group"
          >
            <div 
              onClick={() => asset && setIsImageExpanded(true)}
              className={cn(
                "relative w-full h-full flex items-center justify-center cursor-zoom-in active:scale-[0.98] transition-transform"
              )}
            >
              {asset?.imageUrl ? (
                <img
                  src={asset.imageUrl}
                  alt={asset.title}
                  className={cn(
                    "w-full h-full object-contain transition-all duration-300 drop-shadow-lg group-hover:scale-110",
                    imageLoaded ? "opacity-100" : "opacity-0"
                  )}
                  onLoad={() => setImageLoaded(true)}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                  <Sticker size={40} />
                </div>
              )}
            </div>
          </div>

          {/* Details Area */}
          <div className="w-full bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-5">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                {asset ? (
                  <>
                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      <Badge variant="secondary" className="bg-raccoon-orange/10 text-raccoon-orange hover:bg-raccoon-orange/20 border-none text-[10px] font-black uppercase tracking-wider">
                        Sticker
                      </Badge>
                      {asset.categories?.map((cat: any) => (
                        <Badge key={cat.id} variant="secondary" className="bg-gray-100 text-gray-500 hover:bg-gray-200 border-none text-[10px] font-bold">
                          #{cat.name}
                        </Badge>
                      ))}
                    </div>
                    <h1 className="text-[22px] font-black text-raccoon-dark leading-tight break-keep">
                      {asset.title}
                    </h1>
                  </>
                ) : (
                  <div className="h-20 flex flex-col gap-2">
                    <div className="w-16 h-4 bg-gray-100 animate-pulse rounded" />
                    <div className="w-32 h-8 bg-gray-100 animate-pulse rounded" />
                  </div>
                )}
              </div>
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={handleLike}
                  disabled={loading}
                  className={cn(
                    "p-3 rounded-full shrink-0 transition-all active:scale-95 shadow-sm border border-gray-100 disabled:opacity-50",
                    asset?.isLiked ? "bg-cotton-pink/10 text-cotton-pink" : "bg-gray-50 text-gray-400"
                  )}
                >
                  <Heart 
                    size={20} 
                    className={cn("transition-colors", asset?.isLiked ? "fill-cotton-pink text-cotton-pink" : "text-gray-400")} 
                  />
                </button>
                <span className="text-[10px] font-black text-raccoon-dark/40">{asset?.likeCount || 0}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 py-4 border-y border-gray-50">
              <div className="w-11 h-11 rounded-full bg-gray-100 overflow-hidden border border-gray-200 shrink-0 shadow-inner flex items-center justify-center text-gray-400">
                {asset?.creator?.profileImageUrl ? (
                  <img
                    src={asset.creator.profileImageUrl}
                    alt="creator"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={24} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-gray-400 font-bold mb-0.5 uppercase tracking-tighter">Creator</p>
                <p className="text-[13px] font-bold text-raccoon-dark truncate">
                  {asset ? `@${asset.creator?.nickname || '제작자'}` : '...'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">에셋 설명</p>
              <div className="text-[13px] text-gray-500 leading-relaxed font-medium whitespace-pre-wrap break-words">
                {asset?.description || (loading ? '정보를 불러오는 중...' : '이 스티커에 대한 설명이 없습니다.')}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Close Button — fixed for visual viewport alignment on mobile */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-md mx-auto px-6 pt-8 pb-[max(calc(0.875rem+env(safe-area-inset-bottom,0px)),1.25rem)] bg-gradient-to-t from-white via-white to-white">
        <Button
          onClick={handleBack}
          className="w-full py-6 rounded-2xl font-bold text-[15px] cotton-gradient text-white shadow-xl shadow-cotton-pink/20 flex items-center justify-center gap-2 hover:scale-[1.02] transition-transform active:scale-95 border-none"
        >
          목록으로 돌아가기
        </Button>
        </div>
      </div>

      {/* Image Expansion Modal */}
      <AnimatePresence>
        {isImageExpanded && asset && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsImageExpanded(false)}
            className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
          >
            <motion.img 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={asset.imageUrl}
              alt={asset.title}
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
