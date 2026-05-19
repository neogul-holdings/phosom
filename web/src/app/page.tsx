"use client";

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '@/lib/api';
import { useAuth } from '@/hooks/auth/useAuth';
import { useAuthStore } from '@/store/auth';
import { STORAGE_KEYS } from '@/lib/auth/storage-keys';
import {
  clearPendingEditFrameRaw,
  consumePendingEditFrameRaw,
  consumePendingIntentRaw,
  setPendingEditFrameRaw,
  setPendingIntentRaw,
} from '@/lib/auth/pendingIntentStorage';
import { exploreStorage } from '@/utils/storage/exploreStorage';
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
import LoginModal from '@/components/auth/LoginModal';
import type { EditorInitialAction } from '@/lib/editor/editorInitialAction';

type View = 'landing' | 'home' | 'editor' | 'mypage' | 'camera' | 'explore' | 'manage-frames';

/** 촬영 화면에서 뒤로가기 시 복귀 가능한 뷰로 정규화 */
function pickSafeCameraReturnView(from: View): View {
  switch (from) {
    case 'home':
    case 'explore':
    case 'mypage':
    case 'editor':
    case 'manage-frames':
      return from;
    case 'landing':
      return 'home';
    default:
      return 'home';
  }
}

/** 프레임/에셋 상세 등 SPA 밖 경로로만 복귀 허용 (오픈 리다이렉트 방지) */
function parseSafeCameraReturnPath(raw: string | null): string | null {
  if (!raw) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw.trim());
  } catch {
    return null;
  }
  if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
  if (decoded.includes('://')) return null;
  if (decoded.startsWith('/frames/') || decoded.startsWith('/assets/')) {
    return decoded.split('?')[0] || null;
  }
  return null;
}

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
  const currentViewRef = useRef<View>(currentView);
  currentViewRef.current = currentView;
  const viewBeforeCameraRef = useRef<View>('home');
  /** `/frames/...` 등 메인 앱 밖으로 돌아갈 때 router.push에 사용 */
  const cameraReturnExternalHrefRef = useRef<string | null>(null);
  const isHydrated = React.useRef(false);

  /** 상세→촬영 등 URL/세션으로 곧바로 촬영 들어갈 때, 탭 복구 전에 카메라 UI를 잡아 중간 탭이 한 프레임도 안 보이게 함 */
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const fromUrl = searchParams.get('use_frame_id');
    const pending = sessionStorage.getItem('phosom.pending_use_frame');
    if (fromUrl || pending) {
      setCurrentView('camera');
    }
  }, [searchParams]);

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
  const [pendingAction, setPendingAction] = useState<EditorInitialAction>(null);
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
  const [editorInitialAction, setEditorInitialAction] = useState<EditorInitialAction>(null);
  const [editingFrameData, setEditingFrameData] = useState<any | null>(null);
  const [editorReturnView, setEditorReturnView] = useState<"home" | "explore" | "mypage" | "manage-frames">('home');
  const [initialCameraShots, setInitialCameraShots] = useState<string[]>([]);
  const [initialCameraShowResult, setInitialCameraShowResult] = useState(false);
  const cameraStateRef = useRef<{ shots: string[]; showResult: boolean }>({ shots: [], showResult: false });
  const [loginError, setLoginError] = useState<string | null>(null);
  const intentRestoredRef = useRef(false);
  const prevViewRef = useRef<View>('landing');

  /** 마지막 탭 복구: layout 단계에서 적용해 새로고침 시 랜딩이 한 프레임 보이는 현상 제거 */
  useLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('use_frame_id')) {
      isHydrated.current = true;
      return;
    }
    if (sessionStorage.getItem('phosom.pending_use_frame')) {
      isHydrated.current = true;
      return;
    }
    const savedView = sessionStorage.getItem('phosom_current_view');
    const stableViews = ['home', 'explore', 'mypage'];
    if (savedView && stableViews.includes(savedView)) {
      setCurrentView(savedView as View);
    }
    isHydrated.current = true;
  }, []);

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
  // user 대기: AuthInitializer가 setAccessToken 직후 한 틱 동안 user가 비는 경우가 있어
  // remix/수정 분기 전에 프로필이 준비되도록 함
  useEffect(() => {
    if (!isAuthenticated || !user || intentRestoredRef.current) return;
    const raw = consumePendingIntentRaw();
    if (!raw) return;
    intentRestoredRef.current = true;
    try {
      const intent = JSON.parse(raw) as {
        view?: View;
        action?: EditorInitialAction;
        exploreStickers?: boolean;
        savedFrame?: any;
        shots?: string[];
        showResult?: boolean;
        editFrameId?: string;
        remix?: boolean;
        editorReturnFrom?: 'detail' | 'explore' | 'manage-frames' | 'home';
        cameraReturnView?: View;
        cameraReturnExternalHref?: string;
      };

      if (
        intent.exploreStickers ||
        intent.action?.startsWith('sticker-upload')
      ) {
        exploreStorage.setTabHint('assets');
        setCurrentView('explore');
        return;
      }

      const applyEditorReturnFrom = (
        from?: typeof intent.editorReturnFrom,
      ) => {
        if (from === 'detail' || from === 'explore') {
          setEditorReturnView('explore');
        } else if (from === 'manage-frames') {
          setEditorReturnView('manage-frames');
        } else {
          setEditorReturnView('home');
        }
      };

      if (intent.editFrameId) {
        void (async () => {
          try {
            const res = await fetchApi<any>(`/frames/${intent.editFrameId}`);
            const detail = res?.data || res;
            const uid = useAuthStore.getState().user?.id;
            const smartFromDetail =
              intent.editorReturnFrom === 'detail' &&
              typeof intent.remix !== 'boolean';
            const useRemix = smartFromDetail
              ? uid != null && uid !== detail?.creator?.id
              : intent.remix === true;

            if (useRemix) {
              setEditingFrameData({ ...detail, id: undefined });
            } else {
              setEditingFrameData(detail);
            }
            applyEditorReturnFrom(intent.editorReturnFrom);
            setEditorInitialAction(null);
            setCurrentView('editor');
          } catch (err) {
            console.error('Failed to restore editor frame after login:', err);
            toast.error('프레임 정보를 불러오는 데 실패했습니다.');
          }
        })();
        return;
      }

      if (intent.view === 'editor' || intent.view === 'mypage' || intent.view === 'camera') {
        if (intent.view !== 'camera') {
          cameraReturnExternalHrefRef.current = null;
        }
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
        if (intent.view === 'camera') {
          const ext = parseSafeCameraReturnPath(
            intent.cameraReturnExternalHref ?? null,
          );
          if (ext) {
            cameraReturnExternalHrefRef.current = ext;
          } else {
            cameraReturnExternalHrefRef.current = null;
            const fromIntent = intent.cameraReturnView;
            if (fromIntent) {
              viewBeforeCameraRef.current = pickSafeCameraReturnView(fromIntent);
            } else if (typeof window !== 'undefined') {
              const stored = sessionStorage.getItem('phosom_current_view') as View | null;
              viewBeforeCameraRef.current = pickSafeCameraReturnView(stored ?? 'home');
            } else {
              viewBeforeCameraRef.current = 'home';
            }
          }
        }
        setCurrentView(intent.view);
      }
    } catch {
      // 무시
    }
  }, [isAuthenticated, user]);
  
  // 휘발성 초기 상태(로그인 복원용) 사용 후 정리
  // 직전 뷰가 해당 뷰였을 때만 정리하여, 인텐트 복원으로 editor 진입 시
  // 같은 commit phase에서 editorInitialAction이 덮어쓰이지 않도록 함
  useEffect(() => {
    if (prevViewRef.current === 'camera' && currentView !== 'camera') {
      setInitialCameraShots([]);
      setInitialCameraShowResult(false);
    }
    if (prevViewRef.current === 'editor' && currentView !== 'editor') {
      setEditorInitialAction(null);
    }
    prevViewRef.current = currentView;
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
        
        // 로그인 체크: 비로그인 시 모달 표시 후 중단
        if (!isAuthenticated) {
          let editorReturnFrom: 'detail' | 'explore' | 'manage-frames' | 'home' =
            'home';
          if (fromParam === 'detail' || fromParam === 'explore') {
            editorReturnFrom = 'explore';
          } else if (fromParam === 'manage-frames') {
            editorReturnFrom = 'manage-frames';
          }
          setPendingEditFrameRaw(
            JSON.stringify({
              editFrameId,
              remix: isRemix,
              editorReturnFrom,
            }),
          );
          setPendingView('editor');
          setShowLoginModal(true);
          return;
        }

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
        const returnPathFromQuery = parseSafeCameraReturnPath(
          searchParams.get('return_path'),
        );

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
            if (returnPathFromQuery) {
              cameraReturnExternalHrefRef.current = returnPathFromQuery;
            } else {
              cameraReturnExternalHrefRef.current = null;
              // useLayoutEffect로 이미 currentView가 camera일 수 있어, 복귀 탭은 세션에 저장된 값 사용
              const tab = sessionStorage.getItem('phosom_current_view') as View | null;
              viewBeforeCameraRef.current = pickSafeCameraReturnView(
                tab === 'home' || tab === 'explore' || tab === 'mypage'
                  ? tab
                  : 'home',
              );
            }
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
  }, [searchParams, user, isAuthenticated]);



  const handleViewChange = (view: View, initialAction: EditorInitialAction = null) => {
    if ((view === 'editor' || view === 'mypage') && !isAuthenticated) {
      if (initialAction?.startsWith('sticker-upload')) {
        exploreStorage.setTabHint('assets');
        setPendingView('explore');
        setPendingAction(null);
        setPendingIntentRaw(
          JSON.stringify({ view: 'explore', exploreStickers: true }),
        );
        setShowLoginModal(true);
        return;
      }
      setPendingView(view);
      setPendingAction(initialAction);
      setShowLoginModal(true);
      return;
    }
    setEditorInitialAction(initialAction);
    setCurrentView(view);
  };

  const handleLoginStart = () => {
    const pendingEdit = consumePendingEditFrameRaw();
    const isStickerExplore =
      pendingView === 'explore' ||
      pendingAction?.startsWith('sticker-upload');
    if (isStickerExplore) {
      exploreStorage.setTabHint('assets');
    }
    const intent: Record<string, unknown> = isStickerExplore
      ? { view: 'explore', exploreStickers: true }
      : {
          view: pendingView || currentView,
          action: pendingAction,
          savedFrame,
          shots: cameraStateRef.current.shots,
          showResult: cameraStateRef.current.showResult,
        };
    const intentTargetView = isStickerExplore
      ? 'explore'
      : pendingView || currentView;
    if (intentTargetView === 'camera') {
      intent.cameraReturnView = viewBeforeCameraRef.current;
      const ext = cameraReturnExternalHrefRef.current;
      if (ext) intent.cameraReturnExternalHref = ext;
    }
    if (pendingEdit) {
      try {
        Object.assign(intent, JSON.parse(pendingEdit));
      } catch {
        // 무시
      }
    }
    setPendingIntentRaw(JSON.stringify(intent));
  };

  /** 촬영에서 SPA 밖(프레임 상세 등) 또는 메인 탭으로 복귀 */
  const exitCameraToReturnTarget = useCallback(() => {
    const href = cameraReturnExternalHrefRef.current;
    if (href) {
      cameraReturnExternalHrefRef.current = null;
      router.push(href);
      return;
    }
    setCurrentView(pickSafeCameraReturnView(viewBeforeCameraRef.current));
  }, [router]);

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
              cameraReturnExternalHrefRef.current = null;
              viewBeforeCameraRef.current = currentViewRef.current;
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
            const returnTarget = currentViewRef.current;
            cameraReturnExternalHrefRef.current = null;
            framesApi.getByShareId(frame.shareId)
              .then((detail) => {
                setSavedFrame({
                  id: detail.id,
                  url: detail.imageUrl,
                  backgroundColor: extractBackgroundFromFrame(detail),
                  type: parseFrameType(detail),
                });
                viewBeforeCameraRef.current = returnTarget;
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
                viewBeforeCameraRef.current = returnTarget;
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
            // 촬영에서 뒤로가기/완료 후 이탈 시 에디터가 아니라 에디터 진입 전 화면으로
            cameraReturnExternalHrefRef.current = null;
            viewBeforeCameraRef.current = pickSafeCameraReturnView(editorReturnView);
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
                exitCameraToReturnTarget();
              }}
              onBack={exitCameraToReturnTarget}
              onGoToMyPage={() => {
                cameraReturnExternalHrefRef.current = null;
                setCurrentView('mypage');
              }}
          />
      );
      case 'mypage': return (
        <MyPageView
          onUseFrame={(frame) => {
            const returnTarget = currentViewRef.current;
            cameraReturnExternalHrefRef.current = null;
            framesApi.getByShareId(frame.shareId)
              .then((detail) => {
                setSavedFrame({
                  id: detail.id,
                  url: detail.imageUrl,
                  backgroundColor: extractBackgroundFromFrame(detail),
                  type: parseFrameType(detail),
                });
                viewBeforeCameraRef.current = returnTarget;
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
                viewBeforeCameraRef.current = returnTarget;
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
        <ManageFramesView 
          onBack={() => setCurrentView('mypage')} 
          onEditDesign={(frame) => {
            framesApi.getByShareId(frame.shareId)
              .then((detail) => {
                setEditingFrameData(detail);
                setCurrentView('editor');
              })
              .catch(() => {
                toast.error("프레임 정보를 불러오는 데 실패했습니다.");
              });
          }}
        />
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
    <div className="flex flex-col h-dvh max-w-md mx-auto bg-white shadow-2xl overflow-hidden relative">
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
        <nav className="bg-white/80 backdrop-blur-xl border-t border-cotton-pink/10 px-6 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-around items-center z-50 shadow-[0_-10px_20px_rgba(232,96,60,0.05)]">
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
      <LoginModal 
        isOpen={showLoginModal} 
        onClose={() => {
          setShowLoginModal(false);
          clearPendingEditFrameRaw();
        }} 
        onLoginStart={handleLoginStart}
      />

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
