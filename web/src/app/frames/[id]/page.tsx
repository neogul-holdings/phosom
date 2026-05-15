"use client";

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ChevronLeft, Camera, Heart, Share2, User, X, Check, Pencil, AlertCircle, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useAuth } from '@/hooks/auth/useAuth';
import {
  clearPendingIntentRaw,
  setPendingIntentRaw,
} from '@/lib/auth/pendingIntentStorage';
import { toast } from 'sonner';
import LoginModal from '@/components/auth/LoginModal';

export default function FrameDetailPage() {
  const router = useRouter();
  const params = useParams();
  const routeIdRaw = params?.id;
  const id = Array.isArray(routeIdRaw) ? routeIdRaw[0] : routeIdRaw;
  const user = useAuthStore(s => s.user);
  const { isAuthenticated } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [frame, setFrame] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isImageExpanded, setIsImageExpanded] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copyStatus, setCopyStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const closeShareModalButtonRef = React.useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!id) return;

    const fetchUrl = `/frames/${id}`;

    fetchApi<any>(fetchUrl)
      .then(res => {
        const data = res?.data || res;
        
        // 권한 체크: 비공개(PRIVATE)인 경우 제작자 본인만 접근 가능
        if (data.isPublic === 'PRIVATE') {
          if (!user || user.id !== data.creator?.id) {
            toast.error("접근 권한이 없는 비공개 프레임입니다.");
            router.replace('/');
            return;
          }
        }
        
        setFrame(data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to load frame details:", err);
        setError(true);
        setLoading(false);
      });
  }, [id]);

  // 공유 모달이 열렸을 때 Escape 키로 닫기 + 닫기 버튼에 초기 포커스
  useEffect(() => {
    if (!isShareModalOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsShareModalOpen(false);
    };
    window.addEventListener('keydown', handler);
    // motion 애니메이션이 끝나기 직전쯤 포커스 이동
    const focusTimer = window.setTimeout(() => {
      closeShareModalButtonRef.current?.focus();
    }, 50);
    return () => {
      window.removeEventListener('keydown', handler);
      window.clearTimeout(focusTimer);
    };
  }, [isShareModalOpen]);

  if (error) {
    return (
      <div className="flex flex-col h-screen h-dvh max-w-md mx-auto bg-white shadow-2xl relative">
        <div className="flex-1 bg-bg-main flex flex-col items-center justify-center gap-4">
          <p className="text-gray-500 font-bold">프레임 정보를 불러올 수 없습니다.</p>
          <Button onClick={() => router.back()} variant="outline">뒤로가기</Button>
        </div>
      </div>
    );
  }

  const handleUseFrame = () => {
    const returnPath =
      typeof window !== 'undefined' ? window.location.pathname : `/frames/${id}`;
    router.replace(
      `/?use_frame_id=${id}&return_path=${encodeURIComponent(returnPath)}`,
    );
  };

  const handleShare = async () => {
    const url = window.location.href;
    const shareData = {
      title: frame.title || frame.name || '포솜 프레임',
      text: frame.description || '포솜에서 멋진 프레임을 확인해보세요!',
      url: url,
    };

    // 모달과 클립보드 복사는 환경 구분 없이 항상 수행
    setShareUrl(url);
    setIsShareModalOpen(true);
    setCopyStatus('pending');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url)
        .then(() => setCopyStatus('success'))
        .catch(err => {
          console.error('Failed to copy: ', err);
          setCopyStatus('error');
        });
    } else {
      setCopyStatus('error');
    }

    // 모바일에서는 네이티브 공유 시트도 함께 띄움
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile && navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error('Error sharing:', err);
      }
    }
  };

  const toggleLikedFrameStore = useAuthStore(s => s.toggleLikedFrame);

  const handleLike = async () => {
    if (!user) {
      toast.error("로그인이 필요한 서비스입니다.");
      return;
    }
    if (!frame?.id) return;

    const numericId = Number(frame.id);
    const isLiking = !frame.isLiked;
    
    // 낙관적 업데이트: 지역 상태와 전역 상태 모두 즉시 반영
    setFrame(prev => ({
      ...prev,
      isLiked: isLiking,
      likeCount: Math.max(0, (prev.likeCount || 0) + (isLiking ? 1 : -1))
    }));
    toggleLikedFrameStore(numericId);

    try {
      if (isLiking) {
        await fetchApi(`/frames/${numericId}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/frames/${numericId}/likes`, { method: 'DELETE' });
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
      // 롤백
      setFrame(prev => ({
        ...prev,
        isLiked: !isLiking,
        likeCount: Math.max(0, (prev.likeCount || 0) + (!isLiking ? 1 : -1))
      }));
      toggleLikedFrameStore(numericId);
      toast.error("처리 중 오류가 발생했습니다.");
    }
  };

  const persistPostLoginEditorIntent = () => {
    const editId =
      frame?.shareId != null
        ? String(frame.shareId)
        : id != null
          ? String(id)
          : '';
    if (!editId) return;
    setPendingIntentRaw(
      JSON.stringify({
        view: 'editor',
        editFrameId: editId,
        editorReturnFrom: 'detail',
      }),
    );
  };

  const handleLoginStart = () => {
    persistPostLoginEditorIntent();
  };

  const handleBack = () => {
    if (window.history.length <= 2) {
      router.replace('/');
    } else {
      router.back();
    }
  };

  return (
    <div className="flex flex-col h-screen h-dvh max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative">
      <div className="flex-1 relative bg-bg-main overflow-y-auto pb-40">
        {/* App Bar */}
        <header className="sticky top-0 left-0 right-0 z-50 bg-bg-main/80 backdrop-blur-md px-5 h-[60px] flex items-center justify-between">
          <button onClick={handleBack} className="p-2 -ml-2 text-gray-500 hover:text-raccoon-dark transition-colors rounded-full bg-white/50 shadow-sm border border-gray-100 relative z-10">
            <ChevronLeft size={24} />
          </button>

          {/* 포솜 로고 + 타이틀 (수학적 진정한 중앙 정렬) */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer active:scale-95 transition-transform"
            onClick={() => router.push('/')}
          >
            <div className="relative flex items-center">
              <h1 className="text-[20px] font-display font-black tracking-tight mt-[3px]">
                <span className="text-raccoon-dark">포</span>
                <span className="text-cotton-pink">솜</span>
              </h1>
              {/* 이미지의 너비가 중앙 정렬에 영향을 미치지 않도록 absolute 처리 (글자 우측에 부착) */}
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
          {/* Frame Image Area */}
          <div 
            className="w-full max-w-[280px] aspect-[3/4] bg-gray-100 rounded-[32px] p-2.5 shadow-xl shadow-gray-200/50 border border-gray-100 relative overflow-hidden"
          >
            <div 
              onClick={() => frame && setIsImageExpanded(true)}
              className={cn(
                "relative w-full h-full rounded-[24px] overflow-hidden flex items-center justify-center cursor-zoom-in active:scale-[0.98]"
              )}
            >
              {frame?.imageUrl || frame?.thumbnailUrl || frame?.image ? (
                <img
                  src={frame.imageUrl || frame.thumbnailUrl || frame.image}
                  alt={frame.title || frame.name}
                  className={cn(
                    "w-full h-full object-contain transition-opacity duration-300",
                    imageLoaded ? "opacity-100" : "opacity-0"
                  )}
                  onLoad={() => setImageLoaded(true)}
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
          </div>

          {/* Details Area */}
          <div className="w-full bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-5">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                {frame ? (
                  <>
                    <Badge variant="secondary" className="bg-cotton-pink/10 text-cotton-pink hover:bg-cotton-pink/20 border-none mb-2 text-[11px] font-bold">
                      {frame?.categories?.[0] || frame?.tag || (frame?.isPublic === 'PUBLIC' ? '공개' : '비공개')}
                    </Badge>
                    <h1 className="text-[22px] font-black text-raccoon-dark leading-tight break-keep">
                      {frame?.title || frame?.name}
                    </h1>
                  </>
                ) : (
                  <div className="h-20" /> /* Space for content while loading */
                )}
              </div>
              <div className="flex items-start gap-2">
                {frame?.isPublic !== 'PRIVATE' && (
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={handleLike}
                      disabled={loading}
                      className={cn(
                        "p-3 rounded-full shrink-0 transition-all active:scale-95 shadow-sm border border-gray-100 disabled:opacity-50",
                        frame?.isLiked ? "bg-cotton-pink/10 text-cotton-pink" : "bg-gray-50 text-gray-400"
                      )}
                    >
                      <Heart size={18} fill={frame?.isLiked ? "currentColor" : "none"} />
                    </button>
                    <span className="text-[10px] font-black text-raccoon-dark/40">{frame?.likeCount || 0}</span>
                  </div>
                )}
                {frame?.isPublic !== 'PRIVATE' && (
                  <div className="flex flex-col items-center gap-1">
                    <button
                      onClick={handleShare}
                      disabled={loading}
                      className="p-3 bg-gray-50 rounded-full shrink-0 text-gray-400 hover:text-cotton-pink transition-all active:scale-95 shadow-sm border border-gray-100 disabled:opacity-50"
                    >
                      <Share2 size={18} />
                    </button>
                    <span className="text-[10px] font-black text-raccoon-dark/40">공유</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 py-4 border-y border-gray-50">
              <div className="w-11 h-11 rounded-full bg-gray-100 overflow-hidden border border-gray-200 shrink-0 shadow-inner flex items-center justify-center text-gray-400">
                {frame?.creator?.profileImageUrl ? (
                  <img
                    src={frame.creator.profileImageUrl}
                    alt="creator"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User size={24} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-gray-400 font-bold mb-0.5">크리에이터</p>
                <p className="text-[13px] font-bold text-raccoon-dark truncate">
                  {frame ? `@${frame?.creator?.nickname || frame?.creatorNickname || '제작자'}` : '...'}
                </p>
              </div>
            </div>

            <div className="text-[13px] text-gray-500 leading-relaxed font-medium whitespace-pre-wrap break-words">
              {frame?.description || (loading ? '정보를 불러오는 중...' : '이 프레임을 사용하여 멋진 네컷 사진을 만들어보세요!')}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Floating Action Bar — fixed so it tracks the visual viewport (mobile browser chrome / body fixed) */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-md mx-auto px-6 pt-8 pb-[max(calc(0.875rem+env(safe-area-inset-bottom,0px)),1.25rem)] bg-gradient-to-t from-white via-white/95 to-transparent">
        <div className="flex gap-3">
          <Button
            onClick={handleUseFrame}
            disabled={loading}
            className="flex-[2] py-6 rounded-2xl font-bold text-[15px] cotton-gradient text-white shadow-xl shadow-cotton-pink/20 flex items-center justify-center gap-2 hover:scale-[1.02] transition-transform active:scale-95 border-none disabled:opacity-50 disabled:grayscale-[0.5]"
          >
            <Camera size={18} />
            {loading ? '정보를 불러오는 중...' : '촬영하기'}
          </Button>

          {frame && (
            <Button
              onClick={() => {
                if (!isAuthenticated) {
                  persistPostLoginEditorIntent();
                  setShowLoginModal(true);
                  return;
                }
                if (user && user.id === frame.creator?.id) {
                  router.push(`/?edit_frame_id=${id}&from=detail`);
                } else {
                  // 다른 사람의 프레임이면 '가져오기' (레시피 복제)
                  router.push(`/?edit_frame_id=${id}&remix=true&from=detail`);
                }
              }}
              variant="outline"
              className="flex-1 py-6 rounded-2xl font-bold text-[15px] border-2 border-gray-100 text-gray-500 hover:bg-gray-50 hover:text-raccoon-dark transition-all active:scale-95"
            >
              <Pencil size={18} className="mr-1" />
              {user && user.id === frame.creator?.id ? '수정' : '가져오기'}
            </Button>
          )}
        </div>
        </div>
      </div>
      {/* Share Modal (QR + clipboard notice) */}
      <AnimatePresence>
        {isShareModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsShareModalOpen(false)}
            className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="share-modal-title"
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 24, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[320px] bg-white rounded-3xl p-6 shadow-2xl"
            >
              <button
                ref={closeShareModalButtonRef}
                onClick={() => setIsShareModalOpen(false)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-raccoon-dark transition-colors rounded-full hover:bg-gray-50 active:scale-95"
                aria-label="닫기"
              >
                <X size={18} />
              </button>

              <div className="text-center mb-5">
                <h2 id="share-modal-title" className="text-[17px] font-black text-raccoon-dark">프레임 공유하기</h2>
                <p className="text-[12px] text-gray-400 font-medium mt-1">QR 코드를 스캔해 친구에게 공유해보세요</p>
              </div>

              <div className="flex justify-center mb-5">
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                  <QRCodeSVG
                    value={shareUrl}
                    size={200}
                    level="H"
                    marginSize={2}
                    bgColor="#ffffff"
                    fgColor="#2d2a26"
                  />
                </div>
              </div>

              {copyStatus === 'success' && (
                <div className="flex items-center justify-center gap-2 py-3 px-4 bg-cotton-pink/10 rounded-2xl" role="status" aria-live="polite">
                  <Check size={14} className="text-cotton-pink shrink-0" />
                  <p className="text-[12px] font-bold text-cotton-pink">
                    클립보드에 링크가 복사되었습니다
                  </p>
                </div>
              )}
              {copyStatus === 'pending' && (
                <div className="flex items-center justify-center gap-2 py-3 px-4 bg-gray-50 rounded-2xl" role="status" aria-live="polite">
                  <Loader2 size={14} className="text-gray-400 shrink-0 animate-spin" />
                  <p className="text-[12px] font-bold text-gray-500">
                    링크를 클립보드에 복사하는 중…
                  </p>
                </div>
              )}
              {copyStatus === 'error' && (
                <div className="flex items-center justify-center gap-2 py-3 px-4 bg-red-50 rounded-2xl" role="status" aria-live="polite">
                  <AlertCircle size={14} className="text-red-500 shrink-0" />
                  <p className="text-[12px] font-bold text-red-500">
                    클립보드 복사에 실패했어요. 위 QR을 사용해주세요.
                  </p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Expansion Modal */}
      <AnimatePresence>
        {isImageExpanded && frame && (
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
              src={frame.imageUrl || frame.thumbnailUrl || frame.image}
              alt={frame.title || frame.name}
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        )}
      </AnimatePresence>
      <LoginModal 
        isOpen={showLoginModal} 
        onClose={() => {
          setShowLoginModal(false);
          clearPendingIntentRaw();
        }} 
        onLoginStart={handleLoginStart}
      />
    </div>
  );
}
