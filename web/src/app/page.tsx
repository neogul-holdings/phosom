"use client";

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/hooks/auth/useAuth';
import { useAuthStore } from '@/store/auth';
import { buildKakaoAuthUrl } from '@/lib/auth/kakao';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';
import HomeView from '@/components/home/HomeView';
import EditorView from '@/components/editor/EditorView';
import CameraView from '@/components/camera/CameraView';
import MyPageView from '@/components/mypage/MyPageView';
import ExploreView from '@/components/explore/ExploreView';
import LandingView from '@/components/landing/LandingView';
import ManageFramesView from '@/components/mypage/ManageFramesView';
import { cn } from '@/lib/utils';
import { HomeIcon, EditorIcon, CameraIcon, UserIcon, SearchIcon } from '@/components/icons/CustomIcons';
import { framesApi } from '@/lib/api/frames';
import { assetsApi } from '@/lib/api/assets';
import { filesApi, uploadToPresignedUrl } from '@/lib/api/files';
import { toast } from 'sonner';
import { parseFrameType, extractBackgroundFromFrame } from '@/utils/frameUtils';

type View = 'landing' | 'home' | 'editor' | 'mypage' | 'camera' | 'explore' | 'manage-frames';

export default function App() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, logout } = useAuth();
  const queryClient = useQueryClient();
  const welcomeBannerPending = useAuthStore((s) => s.welcomeBannerPending);
  const setWelcomeBannerPending = useAuthStore(
    (s) => s.setWelcomeBannerPending,
  );
  const showLoginModal = useAuthStore((s) => s.showLoginModal);
  const setShowLoginModal = useAuthStore((s) => s.setShowLoginModal);
  const user = useAuthStore((s) => s.user);

  const [currentView, setCurrentView] = useState<View>('landing');
  const isHydrated = React.useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedView = sessionStorage.getItem('phosom_current_view');
      // Always skip landing if we have a saved view other than landing
      // because landing is the splash page.
      // 휘발성 뷰(camera, editor)는 복구 대상에서 제외하여 뒤로가기 시 오동작 방지
      const stableViews = ['home', 'explore', 'mypage'];
      if (savedView && stableViews.includes(savedView)) {
        setCurrentView(savedView as View);
      }
      isHydrated.current = true;
    }
  }, []);

  useEffect(() => {
    if (isHydrated.current) {
      // 휘발성 뷰는 세션에 저장하지 않아 의도치 않은 복구 방지
      const stableViews = ['home', 'explore', 'mypage'];
      if (stableViews.includes(currentView)) {
        sessionStorage.setItem('phosom_current_view', currentView);
      }
    }
  }, [currentView]);
  const [savedFrame, setSavedFrame] = useState<{ id: number | null, url: string, type: any, backgroundColor?: string, backgroundImage?: string } | null>(null);
  const [pendingView, setPendingView] = useState<View | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [exploreCategory, setExploreCategory] = useState<string | null>(null);
  const likedFrameIds = useAuthStore(s => s.likedFrameIds);
  const likedAssetIds = useAuthStore(s => s.likedAssetIds);
  const setLikedFrameIds = useAuthStore(s => s.setLikedFrameIds);
  const setLikedAssetIds = useAuthStore(s => s.setLikedAssetIds);
  const toggleLikedFrameStore = useAuthStore(s => s.toggleLikedFrame);
  const toggleLikedAssetStore = useAuthStore(s => s.toggleLikedAsset);

  // 인증 필요 뷰에 머물러 있다면 홈으로 이동시켜 잔존 컴포넌트의 me 재호출(401) 방지
  useEffect(() => {
    if (!isAuthenticated) {
      setCurrentView((prev) =>
        prev === 'mypage' || prev === 'manage-frames' ? 'home' : prev,
      );
    }
  }, [isAuthenticated]);
  const [editorInitialAction, setEditorInitialAction] = useState<string | null>(null);
  const [editingFrameData, setEditingFrameData] = useState<any | null>(null);
  const [editorReturnView, setEditorReturnView] = useState<View>('home');
  const [initialCameraShots, setInitialCameraShots] = useState<string[]>([]);
  const [initialCameraShowResult, setInitialCameraShowResult] = useState(false);
  const cameraStateRef = useRef<{ shots: string[]; showResult: boolean }>({ shots: [], showResult: false });
  const [loginModalView, setLoginModalView] = useState<'prompt' | 'methods'>('prompt');
  const [loginError, setLoginError] = useState<string | null>(null);
  const intentRestoredRef = useRef(false);

  // 콜백에서 전달된 로그인 에러 메시지를 1회 픽업
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = sessionStorage.getItem(STORAGE_KEYS.LOGIN_ERROR);
    if (stored) {
      sessionStorage.removeItem(STORAGE_KEYS.LOGIN_ERROR);
      setLoginError(stored);
    }
  }, []);

  // 로그인 에러 토스트 자동 dismiss
  useEffect(() => {
    if (!loginError) return;
    const t = setTimeout(() => setLoginError(null), 5000);
    return () => clearTimeout(t);
  }, [loginError]);

  // 신규 가입 환영 토스트 자동 dismiss
  useEffect(() => {
    if (!welcomeBannerPending) return;
    const t = setTimeout(() => setWelcomeBannerPending(false), 5000);
    return () => clearTimeout(t);
  }, [welcomeBannerPending, setWelcomeBannerPending]);

  // 로그인 후 메인 복귀 시 원래 가려던 뷰 복원 (1회만)
  useEffect(() => {
    if (!isAuthenticated || intentRestoredRef.current) return;
    intentRestoredRef.current = true;
    const raw = sessionStorage.getItem(STORAGE_KEYS.PENDING_INTENT);
    if (!raw) return;
    sessionStorage.removeItem(STORAGE_KEYS.PENDING_INTENT);
    try {
      const intent = JSON.parse(raw) as {
        view?: View;
        action?: 'sticker-upload' | null;
        savedFrame?: any;
        shots?: string[];
        showResult?: boolean;
      };
      if (intent.view === 'editor' || intent.view === 'mypage' || intent.view === 'camera') {
        if (intent.savedFrame) {
          setSavedFrame(intent.savedFrame);
        }
        if (intent.shots) {
          setInitialCameraShots(intent.shots);
        }
        if (intent.showResult) {
          setInitialCameraShowResult(intent.showResult);
        }
        setEditorInitialAction(intent.action ?? null);
        setCurrentView(intent.view);
      }
    } catch {
      // 무시
    }
  }, [isAuthenticated]);
  
  // 휘발성 초기 상태(로그인 복원용) 사용 후 정리
  useEffect(() => {
    if (currentView !== 'camera') {
      setInitialCameraShots([]);
      setInitialCameraShowResult(false);
    }
    if (currentView !== 'editor') {
      setEditorInitialAction(null);
    }
  }, [currentView]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const editFrameId = searchParams.get('edit_frame_id');
      const isRemix = searchParams.get('remix') === 'true';
      const fromParam = searchParams.get('from');
      const pendingUseFrame = sessionStorage.getItem("phosom.pending_use_frame");
      const useFrameId = pendingUseFrame || searchParams.get('use_frame_id');

      if (editFrameId) {
        // [1순위] 수정/리믹스 모드 진입
        // 복귀 경로 설정
        if (fromParam === 'detail' || fromParam === 'explore') {
          setEditorReturnView('explore');
        } else if (fromParam === 'manage-frames') {
          setEditorReturnView('manage-frames');
        }

        fetchApi<any>(`/frames/${editFrameId}`)
          .then(res => {
            const detail = res?.data || res;
            if (isRemix) {
              setEditingFrameData({ ...detail, id: undefined });
            } else {
              setEditingFrameData(detail);
            }
            setCurrentView('editor');
            router.replace('/', { scroll: false });
          })
          .catch(err => {
            console.error("Failed to fetch frame for editing:", err);
            toast.error("프레임 정보를 불러오는 데 실패했습니다.");
            router.replace('/', { scroll: false });
          });
      } else if (useFrameId) {
        // [2순위] 촬영 모드 진입 (기존 세션 데이터 소거)
        if (pendingUseFrame) sessionStorage.removeItem("phosom.pending_use_frame");

        fetchApi<any>(`/frames/${useFrameId}`)
          .then(res => {
            const frame = res?.data || res || {};
            
            // 권한 체크: 비공개(PRIVATE)인 경우 제작자 본인만 접근 가능
            if (frame.isPublic === 'PRIVATE') {
              if (!user || user.id !== (frame.creatorId || frame.creator?.id)) {
                toast.error("접근 권한이 없는 비공개 프레임입니다.");
                router.replace('/', { scroll: false });
                return;
              }
            }

            setSavedFrame({
              id: frame.id || frame.frameId || null,
              url: frame.presetObjectKey || frame.presetUrl || frame.imageUrl || frame.thumbnailUrl || frame.overlayImage || null,
              backgroundColor: extractBackgroundFromFrame(frame),
              type: parseFrameType(frame),
            });
            setCurrentView('camera');
            router.replace('/', { scroll: false });
          })
          .catch(err => {
            console.error("Failed to fetch frame for deep link:", err);
            toast.error("프레임 정보를 불러오는 데 실패했습니다.");
            router.replace('/', { scroll: false });
          });
      }
    }
  }, [searchParams, user]);



  const handleViewChange = (view: View, initialAction: string | null = null) => {
    if ((view === 'editor' || view === 'mypage') && !isAuthenticated) {
      setPendingView(view);
      setPendingAction(initialAction);
      setShowLoginModal(true);
      return;
    }
    setEditorInitialAction(initialAction);
    setCurrentView(view);
  };

  const startKakaoLogin = () => {
    const intent = {
      view: pendingView || currentView,
      action: pendingAction,
      savedFrame: savedFrame,
      shots: cameraStateRef.current.shots,
      showResult: cameraStateRef.current.showResult
    };
    sessionStorage.setItem(
      STORAGE_KEYS.PENDING_INTENT,
      JSON.stringify(intent),
    );
    window.location.href = buildKakaoAuthUrl();
  };

  const syncLikedFrames = useCallback((likedIds: number[], allIds: number[]) => {
    const currentSet = new Set(likedFrameIds);
    allIds.forEach(id => {
      if (likedIds.includes(id)) currentSet.add(id);
      else currentSet.delete(id);
    });
    setLikedFrameIds(Array.from(currentSet));
  }, [likedFrameIds, setLikedFrameIds]);

  const syncLikedAssets = useCallback((likedIds: number[], allIds: number[]) => {
    const currentSet = new Set(likedAssetIds);
    allIds.forEach(id => {
      if (likedIds.includes(id)) currentSet.add(id);
      else currentSet.delete(id);
    });
    setLikedAssetIds(Array.from(currentSet));
  }, [likedAssetIds, setLikedAssetIds]);

  const toggleLike = async (id: number | string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const numericId = Number(id);
    const isLiking = !likedFrameIds.includes(numericId);

    // 1. 좋아요 상태 즉시 반영 (Optimistic Update)
    toggleLikedFrameStore(numericId);
    
    // 2. 캐시 업데이트 (HomeView 등의 likeCount)
    const queryKeys = [['frames', 'trending'], ['frames', 'new']];
    queryKeys.forEach(key => {
      queryClient.setQueryData(key, (old: any) => {
        if (!old) return old;
        const items = Array.isArray(old) ? old : (old.content || old.data || []);
        const updatedItems = items.map((item: any) =>
          Number(item.id) === numericId
            ? { ...item, likeCount: Math.max(0, (item.likeCount || 0) + (isLiking ? 1 : -1)) }
            : item
        );
        return Array.isArray(old) ? updatedItems : { ...old, content: updatedItems };
      });
    });

    try {
      if (isLiking) {
        await fetchApi(`/frames/${numericId}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/frames/${numericId}/likes`, { method: 'DELETE' });
      }
      queryClient.invalidateQueries({ queryKey: ['users', 'me', 'likes', 'frames'] });
    } catch (err) {
      console.error("Failed to toggle frame like:", err);
      // 실패 시 롤백
      toggleLikedFrameStore(numericId);
      toast.error("처리 중 오류가 발생했습니다.");
    }
  };

  const handleToggleSaveAsset = async (id: number | string) => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const numericId = Number(id);
    const isLiking = !likedAssetIds.includes(numericId);

    // 전역 저장소 업데이트 (Optimistic Update)
    toggleLikedAssetStore(numericId);

    try {
      if (isLiking) {
        await fetchApi(`/assets/${numericId}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/assets/${numericId}/likes`, { method: 'DELETE' });
      }
      queryClient.invalidateQueries({ queryKey: ['users', 'me', 'likes', 'assets'] });
    } catch (err) {
      console.error("Failed to toggle asset like:", err);
      toggleLikedAssetStore(numericId);
      toast.error("처리 중 오류가 발생했습니다.");
    }
  };

  const [lastShots, setLastShots] = useState<string[]>([]);

  const renderView = () => {
    switch (currentView) {
      case 'landing': return (
        <LandingView
          onStart={() => setCurrentView('home')}
        />
      );
      case 'home': return (
          <HomeView
            onStartEditor={() => handleViewChange('editor')}
            onUseFrame={(frame) => {
              setSavedFrame({
                id: frame.id || frame.frameId || null,
                url: frame.presetObjectKey || frame.presetUrl || frame.imageUrl || frame.thumbnailUrl || frame.overlayImage || null,
                backgroundColor: extractBackgroundFromFrame(frame),
                type: {
                  id: 'polaroid-standard',
                  name: frame.name,
                  ratio: 1.2,
                  slots: 1,
                  paddingX: 0.08,
                  paddingY: 0.08,
                  footer: 0.22,
                  category: 'polaroid'
                }
              });
              setCurrentView('camera');
            }}
            onViewFrameDetail={(id, shareId) => router.push(`/frames/${shareId || id}`)}
            onViewAssetDetail={(id, uuid) => router.push(`/assets/${uuid || id}`)}
            onExplore={(category) => {
              setExploreCategory(category);
              setCurrentView('explore');
            }}
            onLogoClick={() => setCurrentView('landing')}
            likedFrames={likedFrameIds}
            toggleLike={toggleLike}
            syncLikedFrames={syncLikedFrames}
          />
      );
      case 'explore': return (
        <ExploreView
          initialCategory={exploreCategory}
          savedAssetIds={likedAssetIds}
          onToggleSaveAsset={handleToggleSaveAsset}
          onStartEditor={(action) => handleViewChange('editor', action)}
          likedFrames={likedFrameIds}
          toggleLike={toggleLike}
          syncLikedFrames={syncLikedFrames}
          syncLikedAssets={syncLikedAssets}
          onUseFrame={(frame) => {
            framesApi.getByShareId(frame.shareId)
              .then((detail) => {
                setSavedFrame({
                  id: detail.id,
                  url: detail.imageUrl,
                  backgroundColor: extractBackgroundFromFrame(detail),
                  type: parseFrameType(detail),
                });
                setCurrentView('camera');
              })
              .catch(() => {
                // 상세 조회 실패 시 기본값으로 폴백
                setSavedFrame({
                  id: frame.id || null,
                  url: frame.imageUrl || null,
                  backgroundColor: extractBackgroundFromFrame(frame),
                  type: parseFrameType(frame),
                });
                setCurrentView('camera');
              });
          }}
        />
      );
      case 'editor': return (
        <EditorView
          onBack={() => {
            const returnView = editorInitialAction?.startsWith('sticker-upload') ? 'explore' : editingFrameData ? 'manage-frames' : 'home';
            setEditorInitialAction(null);
            setEditingFrameData(null);
            setCurrentView(returnView);
          }}
          onSaveFrame={(frameData) => {
            // [추가] 저장 후 바로 촬영으로 넘어갈 때 세션 찌꺼기 청소
            sessionStorage.removeItem("phosom.pending_use_frame");
            setEditorInitialAction(null);
            setEditingFrameData(null);
            setSavedFrame(frameData);
            setCurrentView('camera');
          }}
          onGoToExplore={() => {
            // [추가] 탐색으로 돌아갈 때도 세션 찌꺼기 제거
            sessionStorage.removeItem("phosom.pending_use_frame");
            setEditorInitialAction(null);
            setEditingFrameData(null);
            setCurrentView('explore');
          }}
          initialAction={editorInitialAction}
          editingFrameData={editingFrameData}
          returnView={editorReturnView}
        />
      );
      case 'camera': return (
          <CameraView
              frameData={savedFrame}
              initialShots={initialCameraShots}
              initialShowResult={initialCameraShowResult}
              onStateChange={(state) => {
                cameraStateRef.current = state;
              }}
              onComplete={(shots) => {
                setLastShots(shots);
                setCurrentView('home');
              }}
              onBack={() => setCurrentView('home')}
              onGoToMyPage={() => setCurrentView('mypage')}
          />
      );
      case 'mypage': return (
        <MyPageView
          onUseFrame={(frame) => {
            framesApi.getByShareId(frame.shareId)
              .then((detail) => {
                setSavedFrame({
                  id: detail.id,
                  url: detail.imageUrl,
                  backgroundColor: extractBackgroundFromFrame(detail),
                  type: parseFrameType(detail),
                });
                setCurrentView('camera');
              })
              .catch(() => {
                // 상세 조회 실패 시 기본값으로 폴백
                setSavedFrame({
                  id: frame.id || null,
                  url: frame.imageUrl || null,
                  backgroundColor: extractBackgroundFromFrame(frame),
                  type: parseFrameType(frame),
                });
                setCurrentView('camera');
              });
          }}
          onManageFrames={() => setCurrentView('manage-frames')}
          onLogout={async () => {
            await logout();
            setCurrentView('landing');
          }}
        />
      );
      case 'manage-frames': return (
        <ManageFramesView onBack={() => setCurrentView('mypage')} />
      );
      default: return (
        <HomeView
          onStartEditor={() => handleViewChange('editor')}
          onUseFrame={() => { }}
          onViewFrameDetail={(id, shareId) => router.push(`/frames/${shareId || id}`)}
          onViewAssetDetail={(id, uuid) => router.push(`/assets/${uuid || id}`)}
          onExplore={(category) => {
            setExploreCategory(category);
            handleViewChange('explore');
          }}
          likedFrames={likedFrameIds}
          toggleLike={toggleLike}
        />
      );
    }
  };

  return (
    <div className="flex flex-col h-screen h-dvh max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative">
      <div className="flex-1 relative bg-bg-main overflow-hidden">
        <AnimatePresence>
          <motion.div
            key={currentView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="absolute inset-0"
          >
            {renderView()}
          </motion.div>
        </AnimatePresence>
      </div>

      {currentView !== 'landing' && currentView !== 'camera' && currentView !== 'editor' && (
        <nav className="bg-white/80 backdrop-blur-xl border-t border-cotton-pink/10 px-6 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] flex justify-around items-center z-50 shadow-[0_-10px_20px_rgba(232,96,60,0.05)]">
          <NavButton
            active={currentView === 'home'}
            onClick={() => handleViewChange('home')}
            icon={<HomeIcon active={currentView === 'home'} />}
            label="홈"
          />
          <NavButton
            active={currentView === 'explore'}
            onClick={() => handleViewChange('explore')}
            icon={<SearchIcon active={currentView === 'explore'} />}
            label="탐색"
          />
          <NavButton
            active={(currentView as string) === 'editor'}
            onClick={() => handleViewChange('editor')}
            icon={<EditorIcon active={(currentView as string) === 'editor'} />}
            label="제작"
          />
          <NavButton
            active={currentView === 'mypage'}
            onClick={() => handleViewChange('mypage')}
            icon={<UserIcon active={currentView === 'mypage'} />}
            label="마이"
          />
        </nav>
      )}

      <AnimatePresence>
        {showLoginModal && (
          <div className="absolute inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLoginModal(false)}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white/70 backdrop-blur-2xl rounded-3xl p-10 w-full max-w-xs border border-white/50 shadow-2xl relative flex flex-col items-center text-center"
            >
              {loginModalView === 'prompt' ? (
                <>
                  <div className="w-20 h-20 bg-white/50 backdrop-blur-sm rounded-3xl flex items-center justify-center mb-6 border border-white/50 shadow-sm">
                    <img src="/logo.png" alt="logo" className="w-16 h-16 object-contain" />
                  </div>
                  <h3 className="text-2xl font-black text-raccoon-dark mb-2">로그인이 필요해요!</h3>
                  <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed">
                    제작하기와 마이페이지 기능은<br />로그인 후 이용하실 수 있습니다.
                  </p>
                  <div className="flex flex-col gap-3 w-full">
                    <button
                      onClick={() => setLoginModalView('methods')}
                      className="w-full py-4 cotton-gradient text-white rounded-xl font-bold shadow-xl transition-transform active:scale-95"
                    >
                      로그인하기
                    </button>
                    <button
                      onClick={() => setShowLoginModal(false)}
                      className="w-full py-4 bg-white/50 text-gray-400 rounded-xl font-bold transition-colors hover:bg-white/80"
                    >
                      나중에 하기
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-full flex justify-start mb-4">
                    <button
                      onClick={() => setLoginModalView('prompt')}
                      className="p-2 text-gray-400 hover:text-raccoon-dark transition-colors"
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-raccoon-dark mb-2">반가워요!</h3>
                  <p className="text-sm text-gray-500 font-medium mb-8 leading-relaxed">
                    소셜 계정으로 간편하게 시작하세요.
                  </p>
                  <div className="flex flex-col gap-4 w-full">
                    {/* 구글 로그인은 현재 개발 중이므로 환경 변수나 상수로 제어 */}
                    {false && (
                      <button
                        disabled
                        className="w-full py-4 bg-white border border-gray-100 rounded-xl font-bold shadow-sm flex items-center justify-center gap-3 opacity-50 cursor-not-allowed"
                      >
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="google" className="w-5 h-5" />
                        <span className="text-raccoon-dark text-sm">구글로 시작하기 (준비 중)</span>
                      </button>
                    )}
                    <button
                      onClick={startKakaoLogin}
                      className="w-full py-4 bg-[#FEE500] rounded-xl font-bold shadow-sm flex items-center justify-center gap-3 transition-all hover:bg-[#FADA0A] active:scale-95"
                    >
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M10 2C4.47715 2 0 5.35786 0 9.5C0 12.3248 2.06497 14.7766 5.16667 16.0827L4.16667 19.5L7.83333 17.1121C8.52335 17.2023 9.25 17.25 10 17.25C15.5228 17.25 20 13.8921 20 9.75C20 5.60786 15.5228 2.25 10 2.25V2Z" fill="#3C1E1E" />
                      </svg>
                      <span className="text-[#3C1E1E] text-sm">카카오로 시작하기</span>
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {welcomeBannerPending && (
          <motion.div
            key="welcome-toast"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-6 left-1/2 -translate-x-1/2 z-[110] bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl px-5 py-4 max-w-xs border border-cotton-pink/20"
          >
            <p className="text-sm font-black text-raccoon-dark">환영합니다!</p>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              마이페이지에서 닉네임을 자유롭게 변경할 수 있어요.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {loginError && (
          <motion.div
            key="login-error-toast"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-6 left-1/2 -translate-x-1/2 z-[110] bg-red-50/95 backdrop-blur-xl rounded-2xl shadow-xl px-5 py-4 max-w-xs border border-red-200"
          >
            <p className="text-sm font-medium text-red-700">{loginError}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1.5 transition-all duration-300",
        active ? "scale-110" : "text-gray-300"
      )}
    >
      <div className={cn(
        "p-1 rounded-xl transition-all duration-300",
        active ? "cotton-icon-glow" : "bg-transparent"
      )}>
        {icon}
      </div>
      <span className={cn(
        "text-[10px] font-bold tracking-tight transition-all",
        active ? "text-cotton-pink opacity-100" : "text-gray-400 opacity-60"
      )}>{label}</span>
    </button>
  );
}
