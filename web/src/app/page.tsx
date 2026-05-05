"use client";

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
import { filesApi, uploadToPresignedUrl } from '@/lib/api/files';
import { toast } from 'sonner';

type View = 'landing' | 'home' | 'editor' | 'mypage' | 'camera' | 'explore' | 'manage-frames';

export default function App() {
  const { isAuthenticated, logout } = useAuth();
  const welcomeBannerPending = useAuthStore((s) => s.welcomeBannerPending);
  const setWelcomeBannerPending = useAuthStore(
      (s) => s.setWelcomeBannerPending,
  );

  const [currentView, setCurrentView] = useState<View>('landing');
  const isHydrated = React.useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedView = sessionStorage.getItem('phosom_current_view');
      // Always skip landing if we have a saved view other than landing
      // because landing is the splash page.
      if (savedView && savedView !== 'landing') {
        setCurrentView(savedView as View);
      }
      isHydrated.current = true;
    }
  }, []);

  useEffect(() => {
    if (isHydrated.current) {
      sessionStorage.setItem('phosom_current_view', currentView);
    }
  }, [currentView]);
  const [savedFrame, setSavedFrame] = useState<{ id: number | null, url: string, type: any, backgroundColor?: string, backgroundImage?: string } | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [pendingView, setPendingView] = useState<View | null>(null);
  const [pendingAction, setPendingAction] = useState<'sticker-upload' | null>(null);
  const [exploreCategory, setExploreCategory] = useState<string | null>(null);
  const [likedFrames, setLikedFrames] = useState<number[]>([]);
  const [savedAssetIds, setSavedAssetIds] = useState<number[]>([]);

  // 로그아웃/탈퇴 시 프론트엔드 전역 상태(찜 정보) 즉시 초기화 +
  // 인증 필요 뷰에 머물러 있다면 홈으로 이동시켜 잔존 컴포넌트의 me 재호출(401) 방지
  useEffect(() => {
    if (!isAuthenticated) {
      setLikedFrames([]);
      setSavedAssetIds([]);
      setCurrentView((prev) =>
          prev === 'mypage' || prev === 'manage-frames' ? 'home' : prev,
      );
    }
  }, [isAuthenticated]);
  const [editorInitialAction, setEditorInitialAction] = useState<'sticker-upload' | null>(null);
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
      };
      if (intent.view === 'editor' || intent.view === 'mypage') {
        setEditorInitialAction(intent.action ?? null);
        setCurrentView(intent.view);
      }
    } catch {
      // 무시
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const useFrameId = searchParams.get('use_frame_id');
      if (useFrameId) {
        fetchApi<any>(`/frames/${useFrameId}`)
            .then(res => {
              const frame = res?.data || res || {};
              setSavedFrame({
                id: frame.id || frame.frameId || null,
                url: frame.presetObjectKey || frame.presetUrl || frame.imageUrl || frame.thumbnailUrl || frame.overlayImage || null,
                backgroundColor: '#FFFFFF',
                type: parseFrameType(frame),
              });
              setCurrentView('camera');
              // Clean up the URL after consumption
              window.history.replaceState({}, '', '/');
            })
            .catch(err => console.error("Failed to fetch frame for deep link:", err));
      }
    }
  }, []);

  /**
   * 서버 응답의 recipeJson을 파싱해 슬롯 레이아웃 정보를 복원한다.
   * recipeJson은 fabric.js 캔버스 JSON으로, 슬롯 객체(name: "slot-*")의
   * 위치/크기와 저장 당시 캔버스 크기(_canvasWidth, _canvasHeight)를 포함한다.
   */
  const parseFrameType = (frame: any) => {
    try {
      if (frame.recipeJson) {
        const recipe = JSON.parse(frame.recipeJson);
        const canvasW: number = recipe._canvasWidth || 1080;
        const canvasH: number = recipe._canvasHeight || Math.round(1080 * 1.4);
        const slotObjects = (recipe.objects || []).filter(
          (o: any) => o.name?.startsWith('slot') && !o.name?.includes('label')
        );

        if (slotObjects.length > 0) {
          // top → left 기준 정렬: 위→아래, 왼→오른쪽 순서(읽기 순서) 보장
          const sorted = [...slotObjects].sort((a: any, b: any) => {
            const topDiff = (a.top ?? 0) - (b.top ?? 0);
            return Math.abs(topDiff) > 5 ? topDiff : (a.left ?? 0) - (b.left ?? 0);
          });

          const slotsData = sorted.map((o: any) => ({
            // fabric에서 originX: "center"이면 left/top이 중심 좌표임
            left: o.left,
            top: o.top,
            width: (o.width ?? 0) * (o.scaleX ?? 1),
            height: (o.height ?? 0) * (o.scaleY ?? 1),
            rx: o.rx || 0,
            ry: o.ry || 0,
            angle: o.angle || 0,
          }));

          return {
            id: `custom-${frame.shareId || frame.id}`,
            name: frame.title || frame.name || '프레임',
            slots: slotsData.length,
            slotData: slotsData,
            canvasSize: { width: canvasW, height: canvasH },
            ratio: canvasH / canvasW,
            category: 'custom',
          };
        }
      }
    } catch (e) {
      console.error('[parseFrameType] recipeJson 파싱 실패:', e);
    }

    // recipeJson 없거나 슬롯 정보가 없으면 기본값 사용
    return {
      id: 'polaroid-standard',
      name: frame.title || frame.name || '프레임',
      ratio: 1.2,
      slots: 1,
      paddingX: 0.08,
      paddingY: 0.08,
      footer: 0.22,
      category: 'polaroid',
    };
  };


  const handleViewChange = (view: View, initialAction: 'sticker-upload' | null = null) => {
    if ((view === 'editor' || view === 'mypage') && !isAuthenticated) {
      setPendingView(view);
      setPendingAction(initialAction);
      setShowLoginModal(true);
      return;
    }
    setEditorInitialAction(initialAction);
    setCurrentView(view);
  };

  const handleToggleSaveAsset = async (id: number) => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const isLiking = !savedAssetIds.includes(id);

    // Optimistic Update
    setSavedAssetIds(prev =>
        isLiking ? [...prev, id] : prev.filter(sId => sId !== id)
    );

    try {
      if (isLiking) {
        await fetchApi(`/assets/${id}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/assets/${id}/likes`, { method: 'DELETE' });
      }
    } catch (err) {
      console.error("Failed to toggle asset like", err);
      // Revert Optimistic Update
      setSavedAssetIds(prev =>
          !isLiking ? [...prev, id] : prev.filter(sId => sId !== id)
      );
    }
  };

  const startKakaoLogin = () => {
    if (pendingView) {
      sessionStorage.setItem(
          STORAGE_KEYS.PENDING_INTENT,
          JSON.stringify({ view: pendingView, action: pendingAction }),
      );
    }
    window.location.href = buildKakaoAuthUrl();
  };

  const toggleLike = async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const isLiking = !likedFrames.includes(id);

    // Optimistic Update
    setLikedFrames(prev =>
        isLiking ? [...prev, id] : prev.filter(fId => fId !== id)
    );

    try {
      if (isLiking) {
        await fetchApi(`/frames/${id}/likes`, { method: 'POST' });
      } else {
        await fetchApi(`/frames/${id}/likes`, { method: 'DELETE' });
      }
    } catch (err) {
      console.error("Failed to toggle frame like", err);
      // Revert Optimistic Update
      setLikedFrames(prev =>
          !isLiking ? [...prev, id] : prev.filter(fId => fId !== id)
      );
    }
  };

  const syncLikedFrames = useCallback((likedIds: number[], allIds: number[]) => {
    setLikedFrames(prev => {
      const set = new Set(prev);
      allIds.forEach(id => {
        if (likedIds.includes(id)) set.add(id);
        else set.delete(id);
      });
      return Array.from(set);
    });
  }, []);

  const syncLikedAssets = useCallback((likedIds: number[], allIds: number[]) => {
    setSavedAssetIds(prev => {
      const set = new Set(prev);
      allIds.forEach(id => {
        if (likedIds.includes(id)) set.add(id);
        else set.delete(id);
      });
      return Array.from(set);
    });
  }, []);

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
                  backgroundColor: '#FFFFFF',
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
              onExplore={(category) => {
                setExploreCategory(category);
                setCurrentView('explore');
              }}
              onLogoClick={() => setCurrentView('landing')}
              likedFrames={likedFrames}
              toggleLike={toggleLike}
              syncLikedFrames={syncLikedFrames}
          />
      );
      case 'explore': return (
          <ExploreView
              initialCategory={exploreCategory}
              savedAssetIds={savedAssetIds}
              onToggleSaveAsset={handleToggleSaveAsset}
              onStartEditor={(action) => handleViewChange('editor', action)}
              likedFrames={likedFrames}
              toggleLike={toggleLike}
              syncLikedFrames={syncLikedFrames}
              syncLikedAssets={syncLikedAssets}
              onUseFrame={(frame) => {
                framesApi.getByShareId(frame.shareId)
                  .then((detail) => {
                    setSavedFrame({
                      id: detail.id,
                      url: detail.imageUrl,
                      backgroundColor: '#FFFFFF',
                      type: parseFrameType(detail),
                    });
                    setCurrentView('camera');
                  })
                  .catch(() => {
                    // 상세 조회 실패 시 기본값으로 폴백
                    setSavedFrame({
                      id: frame.id || null,
                      url: frame.imageUrl || null,
                      backgroundColor: '#FFFFFF',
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
                const returnView = editorInitialAction === 'sticker-upload' ? 'explore' : 'home';
                setEditorInitialAction(null);
                setCurrentView(returnView);
              }}
              onSaveFrame={(frameData) => {
                setEditorInitialAction(null);
                setSavedFrame(frameData);
                setCurrentView('camera');
              }}
              initialAction={editorInitialAction}
          />
      );
      case 'camera': return (
          <CameraView
              frameData={savedFrame}
              onComplete={(shots) => {
                setLastShots(shots);
                // Optionally could go to editor or home, usually home with success
                setCurrentView('home');
              }}
              onBack={() => setCurrentView('home')}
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
                      backgroundColor: '#FFFFFF',
                      type: parseFrameType(detail),
                    });
                    setCurrentView('camera');
                  })
                  .catch(() => {
                    // 상세 조회 실패 시 기본값으로 폴백
                    setSavedFrame({
                      id: frame.id || null,
                      url: frame.imageUrl || null,
                      backgroundColor: '#FFFFFF',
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
              onExplore={(category) => {
                setExploreCategory(category);
                handleViewChange('explore');
              }}
              likedFrames={likedFrames}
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
            <nav className="bg-white/80 backdrop-blur-xl border-t border-cotton-pink/10 px-6 py-4 flex justify-around items-center z-50 safe-area-bottom shadow-[0_-10px_20px_rgba(232,96,60,0.05)]">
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
                        <div className="w-20 h-20 cotton-gradient rounded-2xl flex items-center justify-center mb-6 shadow-xl bg-white">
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
                          <button
                              disabled
                              className="w-full py-4 bg-white border border-gray-100 rounded-xl font-bold shadow-sm flex items-center justify-center gap-3 opacity-50 cursor-not-allowed"
                          >
                            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="google" className="w-5 h-5" />
                            <span className="text-raccoon-dark text-sm">구글로 시작하기 (준비 중)</span>
                          </button>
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