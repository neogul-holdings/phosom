"use client";

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ChevronLeft, Camera, Heart, Share2, User } from 'lucide-react';
import { motion } from 'motion/react';
import { fetchApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function FrameDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id;

  const [frame, setFrame] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id as string);
    const fetchUrl = isUUID ? `/api/v1/frames/shared/${id}` : `/api/v1/frames/${id}`;

    // Fetch frame detail (handles both FrameDetailResponse and FrameShareResponse)
    fetchApi<any>(fetchUrl)
      .then(res => {
        const data = res?.data || res;
        // Normalize FrameShareResponse to include creator object if missing
        if (isUUID && !data.creator) {
          data.creator = {
            id: data.creatorId,
            nickname: data.creatorNickname,
            profileImageUrl: data.creatorProfileImageUrl || null
          };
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

  if (loading) {
    return (
      <div className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-2xl relative">
        <div className="flex-1 bg-bg-main flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-cotton-pink border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (error || !frame) {
    return (
      <div className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-2xl relative">
        <div className="flex-1 bg-bg-main flex flex-col items-center justify-center gap-4">
          <p className="text-gray-500 font-bold">프레임 정보를 불러올 수 없습니다.</p>
          <Button onClick={() => router.back()} variant="outline">뒤로가기</Button>
        </div>
      </div>
    );
  }

  const handleUseFrame = () => {
    router.push(`/?use_frame_id=${id}`);
  };

  const handleShare = async () => {
    const url = window.location.href;
    const shareData = {
      title: frame.title || frame.name || '포솜 프레임',
      text: frame.description || '포솜에서 멋진 프레임을 확인해보세요!',
      url: url,
    };

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    if (isMobile && navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        alert('클립보드에 링크가 복사되었습니다!');
      } catch (err) {
        console.error('Failed to copy: ', err);
      }
    }
  };

  const handleBack = () => {
    if (window.history.length <= 2) {
      router.replace('/');
    } else {
      router.back();
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative">
      <div className="flex-1 relative bg-bg-main overflow-y-auto pb-32">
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
              <h1 className="text-[20px] font-black tracking-tight mt-[3px]">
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
          <div className="w-full aspect-[3/4] max-w-[280px] bg-white rounded-[32px] p-2.5 shadow-xl shadow-gray-200/50 border border-gray-100 relative">
            <div className="absolute inset-0 bg-gradient-to-tr from-cotton-pink/5 via-transparent to-cotton-blue/5 rounded-[32px]" />
            <div className="relative w-full h-full rounded-[24px] overflow-hidden bg-gray-50">
              <img 
                src={frame.imageUrl || frame.thumbnailUrl || frame.image}
                alt={frame.title || frame.name}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Details Area */}
          <div className="w-full bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-5">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                <Badge variant="secondary" className="bg-cotton-pink/10 text-cotton-pink hover:bg-cotton-pink/20 border-none mb-2 text-[11px] font-bold">
                  {frame.categories?.[0] || frame.tag || (frame.isPublic === 'PUBLIC' ? '공개' : '비공개')}
                </Badge>
                <h1 className="text-[22px] font-black text-raccoon-dark leading-tight break-keep">
                  {frame.title || frame.name}
                </h1>
              </div>
              <button 
                onClick={handleShare}
                className="p-3 bg-gray-50 rounded-full shrink-0 text-gray-400 hover:text-cotton-pink transition-all active:scale-95 shadow-sm border border-gray-100"
              >
                <Share2 size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 py-4 border-y border-gray-50">
              <div className="w-11 h-11 rounded-full bg-gray-100 overflow-hidden border border-gray-200 shrink-0 shadow-inner flex items-center justify-center text-gray-400">
                {frame.creator?.profileImageUrl ? (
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
                <p className="text-[13px] font-bold text-raccoon-dark truncate">@{frame.creator?.nickname || frame.creatorNickname || '제작자'}</p>
              </div>
            </div>

            <div className="text-[13px] text-gray-500 leading-relaxed font-medium">
              {frame.description || '이 프레임을 사용하여 멋진 네컷 사진을 만들어보세요!'}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Floating Action Bar */}
      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white/95 to-transparent pt-12 z-50">
        <Button 
          onClick={handleUseFrame}
          className="w-full py-6 rounded-2xl font-bold text-[15px] cotton-gradient text-white shadow-xl shadow-cotton-pink/20 flex items-center justify-center gap-2 hover:scale-[1.02] transition-transform active:scale-95 border-none"
        >
          <Camera size={18} />
          이 프레임으로 사진 촬영하기
        </Button>
      </div>
    </div>
  );
}
