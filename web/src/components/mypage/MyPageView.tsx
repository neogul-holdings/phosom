'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Bookmark, Download, Heart, Loader2, MoreVertical, Pencil, Settings2, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { usersApi } from '@/lib/api/users';
import { framesApi } from '@/lib/api/frames';
import { assetsApi } from '@/lib/api/assets';
import { photosApi } from '@/lib/api/photos';
import { getErrorMessage } from '@/lib/api/errorMessages';
import type { AssetResponse, FrameResponse, Page } from '@/lib/api/types';
import { usePagedInfiniteQuery } from '@/hooks/common/usePagedInfiniteQuery';
import { applyPhotoBranding, canvasToPngBlob } from '@/lib/image/applyPhotoBranding';
import { useInfiniteScrollSentinel } from '@/hooks/common/useInfiniteScrollSentinel';
import { ProfileEditSheet } from './ProfileEditSheet';
import { SettingsModal } from './SettingsModal';

const MY_FRAMES_PAGE_SIZE = 20;
const MY_PHOTOS_PAGE_SIZE = 20;
const MY_LIKED_FRAMES_PAGE_SIZE = 20;
const MY_LIKED_ASSETS_PAGE_SIZE = 20;
const STUDIO_TOUR_KEY = 'phosom.tour.mypage_studio.seen';

export default function MyPageView({
    onUseFrame,
    onManageFrames,
    onLogout,
}: {
    onUseFrame: (frame: any) => void;
    onManageFrames?: () => void;
    onLogout?: () => void;
}) {
    const [activeTab, setActiveTab] = useState<'photos' | 'frames' | 'likes'>('photos');
    const [likesSubTab, setLikesSubTab] = useState<'frames' | 'stickers'>('frames');
    const router = useRouter();
    const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
    const [isProfileEditSheetOpen, setIsProfileEditSheetOpen] = useState(false);
    const [deletingPhoto, setDeletingPhoto] = useState<{ id: number; image: string } | null>(null);
    const [showStudioTour, setShowStudioTour] = useState(false);

    const dismissStudioTour = () => {
        setShowStudioTour(false);
        if (typeof window !== 'undefined') {
            localStorage.setItem(STUDIO_TOUR_KEY, '1');
        }
    };

    const queryClient = useQueryClient();

    const deletePhotoMutation = useMutation({
        mutationFn: (id: number) => photosApi.remove(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users', 'me', 'photos'] });
            toast.success('사진이 삭제되었어요');
            setDeletingPhoto(null);
        },
        onError: (err) => toast.error(getErrorMessage(err)),
    });

    const removeFromLikedCache = <T extends { id: number }>(
        queryKey: readonly unknown[],
        id: number,
    ) => {
        queryClient.setQueriesData<InfiniteData<Page<T>>>({ queryKey }, (old) => {
            if (!old) return old;
            return {
                ...old,
                pages: old.pages.map((p) => ({
                    ...p,
                    content: p.content.filter((it) => it.id !== id),
                })),
            };
        });
    };

    const toggleLikedFrameStore = useAuthStore(s => s.toggleLikedFrame);
    const toggleLikedAssetStore = useAuthStore(s => s.toggleLikedAsset);

    const unlikeFrameMutation = useMutation({
        mutationFn: (id: number) => framesApi.unlike(id),
        onMutate: async (id) => {
            // 전역 저장소 동기화
            toggleLikedFrameStore(id);

            const queryKey = ['users', 'me', 'likes', 'frames'] as const;
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueriesData({ queryKey });
            removeFromLikedCache<FrameResponse>(queryKey, id);
            return { prev };
        },
        onError: (err, id, ctx) => {
            // 실패 시 원복
            toggleLikedFrameStore(id);
            ctx?.prev.forEach(([k, d]) => queryClient.setQueryData(k as any, d));
            toast.error(getErrorMessage(err));
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['users', 'me', 'likes', 'frames'] });
        },
    });

    const unlikeAssetMutation = useMutation({
        mutationFn: (id: number) => assetsApi.unlike(id),
        onMutate: async (id) => {
            // 전역 저장소 동기화
            toggleLikedAssetStore(id);

            const queryKey = ['users', 'me', 'likes', 'assets'] as const;
            await queryClient.cancelQueries({ queryKey });
            const prev = queryClient.getQueriesData({ queryKey });
            removeFromLikedCache<AssetResponse>(queryKey, id);
            return { prev };
        },
        onError: (err, id, ctx) => {
            // 실패 시 원복
            toggleLikedAssetStore(id);
            ctx?.prev.forEach(([k, d]) => queryClient.setQueryData(k as any, d));
            toast.error(getErrorMessage(err));
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['users', 'me', 'likes', 'assets'] });
        },
    });

    const handleDownloadPhoto = async (id: number, imageUrl: string) => {
        try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.crossOrigin = 'anonymous';
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('image load failed'));
                el.src = imageUrl;
            });

            let blob: Blob;
            try {
                const branded = await applyPhotoBranding(img);
                blob = await canvasToPngBlob(branded);
            } catch {
                const fallback = document.createElement('canvas');
                fallback.width = img.naturalWidth;
                fallback.height = img.naturalHeight;
                const ctx = fallback.getContext('2d');
                if (!ctx) throw new Error('canvas unavailable');
                ctx.drawImage(img, 0, 0);
                blob = await canvasToPngBlob(fallback);
                toast.message('워터마크를 붙이지 못해 원본으로 저장했어요');
            }

            const objectUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objectUrl;
            a.download = `phosom-photo-${id}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(objectUrl);
            toast.success('사진을 저장했어요');
        } catch {
            toast.error('사진을 저장하지 못했어요');
        }
    };

    const { data: me, isPending: isMePending, isError: isMeError } = useQuery({
        queryKey: ['user', 'me'],
        queryFn: usersApi.getMe,
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (isMePending || isMeError) return;
        if (localStorage.getItem(STUDIO_TOUR_KEY)) return;
        const t = setTimeout(() => setShowStudioTour(true), 500);
        return () => clearTimeout(t);
    }, [isMePending, isMeError]);

    const {
        items: framesContent,
        isLoading: isMyFramesLoading,
        isError: isMyFramesError,
        fetchNextPage: fetchNextFramesPage,
        hasNextPage: hasNextFramesPage,
        isFetchingNextPage: isFetchingNextFramesPage,
    } = usePagedInfiniteQuery({
        queryKey: ['users', 'me', 'frames', { size: MY_FRAMES_PAGE_SIZE }],
        queryFn: ({ page, size }) => framesApi.getMyFrames({ page, size }),
        size: MY_FRAMES_PAGE_SIZE,
        enabled: activeTab === 'frames',
    });

    const {
        items: photosContent,
        isLoading: isMyPhotosLoading,
        isError: isMyPhotosError,
        fetchNextPage: fetchNextPhotosPage,
        hasNextPage: hasNextPhotosPage,
        isFetchingNextPage: isFetchingNextPhotosPage,
    } = usePagedInfiniteQuery({
        queryKey: ['users', 'me', 'photos', { size: MY_PHOTOS_PAGE_SIZE }],
        queryFn: ({ page, size }) => photosApi.getMyPhotos({ page, size }),
        size: MY_PHOTOS_PAGE_SIZE,
        enabled: activeTab === 'photos',
    });

    const {
        items: likedFramesContent,
        isLoading: isMyLikedFramesLoading,
        isError: isMyLikedFramesError,
        fetchNextPage: fetchNextLikedFramesPage,
        hasNextPage: hasNextLikedFramesPage,
        isFetchingNextPage: isFetchingNextLikedFramesPage,
    } = usePagedInfiniteQuery({
        queryKey: ['users', 'me', 'likes', 'frames', { size: MY_LIKED_FRAMES_PAGE_SIZE }],
        queryFn: ({ page, size }) => framesApi.getLikedFrames({ page, size }),
        size: MY_LIKED_FRAMES_PAGE_SIZE,
        enabled: activeTab === 'likes' && likesSubTab === 'frames',
    });

    const {
        items: likedAssetsContent,
        isLoading: isMyLikedAssetsLoading,
        isError: isMyLikedAssetsError,
        fetchNextPage: fetchNextLikedAssetsPage,
        hasNextPage: hasNextLikedAssetsPage,
        isFetchingNextPage: isFetchingNextLikedAssetsPage,
    } = usePagedInfiniteQuery({
        queryKey: ['users', 'me', 'likes', 'assets', { size: MY_LIKED_ASSETS_PAGE_SIZE }],
        queryFn: ({ page, size }) => assetsApi.getLikedAssets({ page, size }),
        size: MY_LIKED_ASSETS_PAGE_SIZE,
        enabled: activeTab === 'likes' && likesSubTab === 'stickers',
    });

    const sentinelRef = useRef<HTMLDivElement | null>(null);

    useInfiniteScrollSentinel({
        ref: sentinelRef,
        hasNextPage: hasNextFramesPage,
        isFetchingNextPage: isFetchingNextFramesPage,
        fetchNextPage: fetchNextFramesPage,
        enabled: activeTab === 'frames',
    });
    useInfiniteScrollSentinel({
        ref: sentinelRef,
        hasNextPage: hasNextPhotosPage,
        isFetchingNextPage: isFetchingNextPhotosPage,
        fetchNextPage: fetchNextPhotosPage,
        enabled: activeTab === 'photos',
    });
    useInfiniteScrollSentinel({
        ref: sentinelRef,
        hasNextPage: hasNextLikedFramesPage,
        isFetchingNextPage: isFetchingNextLikedFramesPage,
        fetchNextPage: fetchNextLikedFramesPage,
        enabled: activeTab === 'likes' && likesSubTab === 'frames',
    });
    useInfiniteScrollSentinel({
        ref: sentinelRef,
        hasNextPage: hasNextLikedAssetsPage,
        isFetchingNextPage: isFetchingNextLikedAssetsPage,
        fetchNextPage: fetchNextLikedAssetsPage,
        enabled: activeTab === 'likes' && likesSubTab === 'stickers',
    });

    const profileName = me?.nickname ?? '';
    const profileImage = me?.imageUrl || '/logo.png';

    const myPhotos = photosContent.map((p) => ({
        id: p.id,
        image: p.imageUrl,
        isPhoto: true,
    }));

    const myFrames = framesContent.map((f) => ({
        id: f.id,
        image: f.imageUrl,
        shareId: f.shareId,
    }));

    const myLikedFrames = likedFramesContent.map((f) => ({
        id: f.id,
        image: f.imageUrl,
        shareId: f.shareId,
    }));

    const myLikedStickers = likedAssetsContent.map((a) => ({
        id: a.id,
        image: a.imageUrl,
        isSticker: true as const,
    }));

    const displayItems =
        activeTab === 'photos'
            ? myPhotos
            : activeTab === 'frames'
                ? myFrames
                : likesSubTab === 'frames'
                    ? myLikedFrames
                    : myLikedStickers;

    return (
        <div className="h-full flex flex-col bg-white overflow-y-auto scrollbar-hide">
            <div className="relative pb-8 pt-10">
                <div className={cn(
                    "absolute top-0 left-0 right-0 p-5 flex justify-end items-center gap-1",
                    showStudioTour ? "z-[110]" : "z-10",
                )}>
                    <button
                        onClick={() => {
                            if (showStudioTour) dismissStudioTour();
                            onManageFrames?.();
                        }}
                        aria-label="내 제작소 관리"
                        className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                            showStudioTour
                                ? "bg-white text-cotton-pink ring-2 ring-cotton-pink ring-offset-2 ring-offset-black/0"
                                : "text-gray-400 hover:text-raccoon-dark hover:bg-gray-100",
                        )}
                    >
                        <Settings2 size={22} />
                    </button>
                    <button
                        onClick={() => setIsSettingsModalOpen(true)}
                        aria-label="설정"
                        disabled={showStudioTour}
                        className="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 hover:text-raccoon-dark hover:bg-gray-100 transition-colors disabled:pointer-events-none disabled:opacity-30"
                    >
                        <MoreVertical size={24} />
                    </button>
                </div>

                <div className="relative flex flex-col items-center px-6">
                    <button
                        type="button"
                        onClick={() => setIsProfileEditSheetOpen(true)}
                        disabled={isMePending || isMeError}
                        className="w-32 h-32 rounded-full p-1 bg-white shadow-xl z-20 cursor-pointer relative group disabled:cursor-default"
                    >
                        <div className="w-full h-full rounded-full overflow-hidden bg-surface flex items-center justify-center relative">
                            <img
                                src={profileImage}
                                alt="profile"
                                className={cn(
                                    "w-full h-full",
                                    me?.imageUrl ? "object-cover" : "object-contain p-4",
                                )}
                                referrerPolicy="no-referrer"
                            />
                        </div>
                    </button>

                    <div className="mt-4 flex items-center gap-2">
                        {isMePending ? (
                            <div className="h-7 w-32 rounded-md bg-gray-100 animate-pulse" />
                        ) : isMeError ? (
                            <h2 className="text-2xl font-black text-gray-300">불러오기 실패</h2>
                        ) : (
                            <>
                                <h2 className="text-2xl font-black text-raccoon-dark">{profileName}</h2>
                                <button
                                    type="button"
                                    onClick={() => setIsProfileEditSheetOpen(true)}
                                    className="p-1.5 text-gray-400 hover:text-raccoon-dark hover:bg-gray-100 rounded-full transition-colors"
                                    aria-label="프로필 수정"
                                >
                                    <Pencil size={16} />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className="sticky top-0 bg-white z-30 border-t border-gray-100">
                <div className="flex px-6">
                    <TabButton label="피드" isActive={activeTab === 'photos'} onClick={() => setActiveTab('photos')} />
                    <TabButton label="내 프레임" isActive={activeTab === 'frames'} onClick={() => setActiveTab('frames')} />
                    <TabButton label="좋아요" isActive={activeTab === 'likes'} onClick={() => setActiveTab('likes')} />
                </div>
            </div>

            {activeTab === 'likes' && (
                <div className="bg-white px-6 pb-2 border-b border-gray-50 flex gap-2">
                    <button
                        onClick={() => setLikesSubTab('frames')}
                        className={cn(
                            'px-4 py-2 rounded-full text-xs font-bold transition-all',
                            likesSubTab === 'frames' ? 'bg-cotton-pink text-white shadow-sm' : 'bg-gray-50 text-gray-400',
                        )}
                    >
                        프레임
                    </button>
                    <button
                        onClick={() => setLikesSubTab('stickers')}
                        className={cn(
                            'px-4 py-2 rounded-full text-xs font-bold transition-all',
                            likesSubTab === 'stickers' ? 'bg-cotton-pink text-white shadow-sm' : 'bg-gray-50 text-gray-400',
                        )}
                    >
                        스티커
                    </button>
                </div>
            )}
            <div className="p-1 min-h-[400px]">
                {activeTab === 'frames' && isMyFramesLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                        <p className="text-sm font-bold">불러오는 중...</p>
                    </div>
                ) : activeTab === 'frames' && isMyFramesError ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <p className="text-sm font-bold">프레임을 불러오지 못했어요</p>
                    </div>
                ) : activeTab === 'photos' && isMyPhotosLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                        <p className="text-sm font-bold">불러오는 중...</p>
                    </div>
                ) : activeTab === 'photos' && isMyPhotosError && myPhotos.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <p className="text-sm font-bold">사진을 불러오지 못했어요</p>
                    </div>
                ) : activeTab === 'likes' && likesSubTab === 'frames' && isMyLikedFramesLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                        <p className="text-sm font-bold">불러오는 중...</p>
                    </div>
                ) : activeTab === 'likes' && likesSubTab === 'frames' && isMyLikedFramesError && myLikedFrames.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <p className="text-sm font-bold">좋아요한 프레임을 불러오지 못했어요</p>
                    </div>
                ) : activeTab === 'likes' && likesSubTab === 'stickers' && isMyLikedAssetsLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                        <p className="text-sm font-bold">불러오는 중...</p>
                    </div>
                ) : activeTab === 'likes' && likesSubTab === 'stickers' && isMyLikedAssetsError && myLikedStickers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <p className="text-sm font-bold">좋아요한 스티커를 불러오지 못했어요</p>
                    </div>
                ) : (
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                            className={cn('grid gap-1', displayItems.length > 0 ? 'grid-cols-3' : 'grid-cols-1')}
                        >
                            {displayItems.length > 0 ? (
                                displayItems.map((item, i) => (
                                    <motion.div
                                        key={item.id}
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ delay: i * 0.03 }}
                                        onClick={() => {
                                            if (!item.isPhoto && !item.isSticker) {
                                                router.push('/frames/' + ((item as any).shareId || item.id));
                                            }
                                        }}
                                        className={cn(
                                            'aspect-[3/4] bg-gray-100 overflow-hidden relative group rounded-lg',
                                            !item.isPhoto && !item.isSticker && 'cursor-pointer',
                                        )}
                                    >
                                        {item.isSticker ? (
                                            <div className="w-full h-full bg-surface flex items-center justify-center p-2">
                                                <img
                                                    src={item.image}
                                                    alt="sticker"
                                                    className="w-full h-full object-contain"
                                                    referrerPolicy="no-referrer"
                                                />
                                            </div>
                                        ) : (
                                            <img
                                                src={item.image}
                                                alt="content"
                                                className="w-full h-full transition-transform duration-500 object-contain"
                                                referrerPolicy="no-referrer"
                                            />
                                        )}
                                        <div className="absolute inset-0 bg-black/0 transition-colors" />

                                        {activeTab === 'likes' && (
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex flex-col justify-end p-4">
                                                <div className="flex justify-end items-center text-white">
                                                    <div
                                                        className="flex items-center justify-center cursor-pointer shrink-0 p-3 -m-3"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (likesSubTab === 'frames') {
                                                                unlikeFrameMutation.mutate(item.id as number);
                                                            } else {
                                                                unlikeAssetMutation.mutate(item.id as number);
                                                            }
                                                        }}
                                                        role="button"
                                                        aria-label="좋아요 취소"
                                                    >
                                                        <Heart
                                                            size={22}
                                                            fill="#E8603C"
                                                            className="transition-colors text-cotton-pink"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {item.isPhoto && (
                                            <>
                                                <div className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        onClick={(e) => e.stopPropagation()}
                                                        aria-label="사진 메뉴 열기"
                                                        className="absolute top-1 right-1 z-10 p-1 text-white hover:text-white/90 transition-colors focus:outline-none [filter:drop-shadow(0_0_1.5px_rgba(0,0,0,0.95))_drop-shadow(0_0_2.5px_rgba(0,0,0,0.6))]"
                                                    >
                                                        <MoreVertical size={20} />
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" sideOffset={4} className="min-w-0 w-auto p-1.5">
                                                        <DropdownMenuItem
                                                            onClick={() => handleDownloadPhoto(item.id as number, item.image)}
                                                            className="cursor-pointer px-2.5 py-1.5 gap-2"
                                                        >
                                                            <Download size={14} />
                                                            사진 저장
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            variant="destructive"
                                                            onClick={() =>
                                                                setDeletingPhoto({ id: item.id as number, image: item.image })
                                                            }
                                                            className="cursor-pointer px-2.5 py-1.5 gap-2"
                                                        >
                                                            <Trash2 size={14} />
                                                            사진 삭제
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </>
                                        )}
                                    </motion.div>
                                ))
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 text-gray-300 space-y-3">
                                    <div className="p-6 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-100">
                                        <Bookmark size={48} />
                                    </div>
                                    <p className="text-sm font-bold">
                                        아직{' '}
                                        {activeTab === 'photos'
                                            ? '촬영한 사진이'
                                            : activeTab === 'frames'
                                                ? '제작한 프레임이'
                                                : likesSubTab === 'frames'
                                                    ? '좋아요한 프레임이'
                                                    : '좋아요한 스티커가'}{' '}
                                        없어요
                                    </p>
                                </div>
                            )}

                            {activeTab === 'frames' && hasNextFramesPage && (
                                <div
                                    ref={sentinelRef}
                                    className="col-span-full flex items-center justify-center py-6"
                                >
                                    {isFetchingNextFramesPage ? (
                                        <p className="text-xs font-bold text-gray-400">더 불러오는 중...</p>
                                    ) : null}
                                </div>
                            )}

                            {activeTab === 'photos' && hasNextPhotosPage && !isMyPhotosError && (
                                <div
                                    ref={sentinelRef}
                                    className="col-span-full flex items-center justify-center py-6"
                                >
                                    {isFetchingNextPhotosPage ? (
                                        <p className="text-xs font-bold text-gray-400">더 불러오는 중...</p>
                                    ) : null}
                                </div>
                            )}

                            {activeTab === 'likes' && likesSubTab === 'frames' && hasNextLikedFramesPage && !isMyLikedFramesError && (
                                <div
                                    ref={sentinelRef}
                                    className="col-span-full flex items-center justify-center py-6"
                                >
                                    {isFetchingNextLikedFramesPage ? (
                                        <p className="text-xs font-bold text-gray-400">더 불러오는 중...</p>
                                    ) : null}
                                </div>
                            )}

                            {activeTab === 'likes' && likesSubTab === 'frames' && isMyLikedFramesError && myLikedFrames.length > 0 && (
                                <div className="col-span-full flex flex-col items-center justify-center py-6 gap-2 text-gray-400">
                                    <p className="text-sm font-bold">다음 프레임을 불러오지 못했어요</p>
                                    <button
                                        type="button"
                                        onClick={() => fetchNextLikedFramesPage()}
                                        disabled={isFetchingNextLikedFramesPage}
                                        className="px-4 py-2 rounded-full text-xs font-bold bg-cotton-pink text-white shadow-sm disabled:opacity-50"
                                    >
                                        {isFetchingNextLikedFramesPage ? '다시 시도 중...' : '다시 시도'}
                                    </button>
                                </div>
                            )}

                            {activeTab === 'likes' && likesSubTab === 'stickers' && hasNextLikedAssetsPage && !isMyLikedAssetsError && (
                                <div
                                    ref={sentinelRef}
                                    className="col-span-full flex items-center justify-center py-6"
                                >
                                    {isFetchingNextLikedAssetsPage ? (
                                        <p className="text-xs font-bold text-gray-400">더 불러오는 중...</p>
                                    ) : null}
                                </div>
                            )}

                            {activeTab === 'likes' && likesSubTab === 'stickers' && isMyLikedAssetsError && myLikedStickers.length > 0 && (
                                <div className="col-span-full flex flex-col items-center justify-center py-6 gap-2 text-gray-400">
                                    <p className="text-sm font-bold">다음 스티커를 불러오지 못했어요</p>
                                    <button
                                        type="button"
                                        onClick={() => fetchNextLikedAssetsPage()}
                                        disabled={isFetchingNextLikedAssetsPage}
                                        className="px-4 py-2 rounded-full text-xs font-bold bg-cotton-pink text-white shadow-sm disabled:opacity-50"
                                    >
                                        {isFetchingNextLikedAssetsPage ? '다시 시도 중...' : '다시 시도'}
                                    </button>
                                </div>
                            )}

                            {activeTab === 'photos' && isMyPhotosError && myPhotos.length > 0 && (
                                <div className="col-span-full flex flex-col items-center justify-center py-6 gap-2 text-gray-400">
                                    <p className="text-sm font-bold">다음 사진을 불러오지 못했어요</p>
                                    <button
                                        type="button"
                                        onClick={() => fetchNextPhotosPage()}
                                        disabled={isFetchingNextPhotosPage}
                                        className="px-4 py-2 rounded-full text-xs font-bold bg-cotton-pink text-white shadow-sm disabled:opacity-50"
                                    >
                                        {isFetchingNextPhotosPage ? '다시 시도 중...' : '다시 시도'}
                                    </button>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                )}
            </div>

            <div className="h-32" />

            <SettingsModal
                isOpen={isSettingsModalOpen}
                onClose={() => setIsSettingsModalOpen(false)}
                onLogout={onLogout}
            />

            {me && (
                <ProfileEditSheet
                    isOpen={isProfileEditSheetOpen}
                    onClose={() => setIsProfileEditSheetOpen(false)}
                    user={me}
                />
            )}

            <DeletePhotoDialog
                target={deletingPhoto}
                isPending={deletePhotoMutation.isPending}
                onCancel={() => setDeletingPhoto(null)}
                onConfirm={() => {
                    if (deletingPhoto) deletePhotoMutation.mutate(deletingPhoto.id);
                }}
            />

            <StudioTourCoachmark show={showStudioTour} onDismiss={dismissStudioTour} />
        </div>
    );
}

function StudioTourCoachmark({ show, onDismiss }: { show: boolean; onDismiss: () => void }) {
    return (
        <AnimatePresence>
            {show && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onDismiss}
                        className="absolute inset-0 z-[100] bg-black/50 backdrop-blur-sm"
                    />
                    <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ delay: 0.05 }}
                        className="absolute top-[68px] right-3 z-[110] w-[240px] bg-white rounded-2xl p-4 shadow-2xl"
                    >
                        <div className="absolute -top-1.5 right-[60px] w-3 h-3 rotate-45 bg-white" />
                        <p className="relative text-sm font-bold text-raccoon-dark mb-1.5">내 제작소 관리</p>
                        <p className="relative text-xs text-gray-500 leading-relaxed mb-3">
                            여기서 직접 만든 프레임과 스티커를
                            <br />
                            편집하거나 삭제할 수 있어요.
                        </p>
                        <button
                            type="button"
                            onClick={onDismiss}
                            className="relative w-full bg-cotton-pink hover:bg-cotton-pink/90 text-white text-xs font-bold rounded-full py-2 transition-colors"
                        >
                            확인했어요
                        </button>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

function DeletePhotoDialog({
    target,
    isPending,
    onCancel,
    onConfirm,
}: {
    target: { id: number; image: string } | null;
    isPending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <AnimatePresence>
            {target && (
                <div className="absolute inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={isPending ? undefined : onCancel}
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
                    />
                    <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        className="bg-white rounded-2xl p-6 shadow-2xl w-full max-w-sm pointer-events-auto relative z-10"
                    >
                        <div className="flex items-start gap-4 mb-5">
                            <div className="w-16 h-20 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                                <img
                                    src={target.image}
                                    alt="삭제할 사진 미리보기"
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-lg font-bold text-[#1A1A1A] mb-1.5">사진 삭제</h3>
                                <p className="text-sm text-gray-500 leading-relaxed">
                                    정말 이 사진을 삭제하시겠습니까?
                                    <br />
                                    삭제된 사진은 다시 복구할 수 없어요.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <Button
                                onClick={onCancel}
                                disabled={isPending}
                                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl h-12 border-none"
                            >
                                취소
                            </Button>
                            <Button
                                onClick={onConfirm}
                                disabled={isPending}
                                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl h-12 border-none disabled:opacity-60"
                            >
                                {isPending ? <Loader2 size={18} className="animate-spin" /> : '삭제하기'}
                            </Button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

function TabButton({ label, isActive, onClick }: { label: string; isActive: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={cn(
                'flex-1 py-4 text-sm font-black transition-colors relative',
                isActive ? 'text-raccoon-dark' : 'text-gray-400',
            )}
        >
            {label}
            {isActive && (
                <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-cotton-pink rounded-full"
                />
            )}
        </button>
    );
}