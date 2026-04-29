'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Bookmark, MoreVertical, Pencil, Settings2 } from 'lucide-react';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';
import { usersApi } from '@/lib/api/users';
import { framesApi } from '@/lib/api/frames';
import { assetsApi } from '@/lib/api/assets';
import { photosApi } from '@/lib/api/photos';
import { ProfileEditSheet } from './ProfileEditSheet';
import { SettingsModal } from './SettingsModal';

const MY_FRAMES_PAGE_SIZE = 20;
const MY_PHOTOS_PAGE_SIZE = 20;
const MY_LIKED_FRAMES_PAGE_SIZE = 20;
const MY_LIKED_ASSETS_PAGE_SIZE = 20;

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

    const { data: me, isPending: isMePending, isError: isMeError } = useQuery({
        queryKey: ['user', 'me'],
        queryFn: usersApi.getMe,
    });

    const {
        data: myFramesData,
        isLoading: isMyFramesLoading,
        isError: isMyFramesError,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfiniteQuery({
        queryKey: ['users', 'me', 'frames', { size: MY_FRAMES_PAGE_SIZE }],
        queryFn: ({ pageParam }) =>
            framesApi.getMyFrames({ page: pageParam, size: MY_FRAMES_PAGE_SIZE }),
        initialPageParam: 0,
        getNextPageParam: (lastPage) =>
            lastPage.last ? undefined : lastPage.number + 1,
        enabled: activeTab === 'frames',
    });

    const {
        data: myPhotosData,
        isLoading: isMyPhotosLoading,
        isError: isMyPhotosError,
        fetchNextPage: fetchNextPhotosPage,
        hasNextPage: hasNextPhotosPage,
        isFetchingNextPage: isFetchingNextPhotosPage,
    } = useInfiniteQuery({
        queryKey: ['users', 'me', 'photos', { size: MY_PHOTOS_PAGE_SIZE }],
        queryFn: ({ pageParam }) =>
            photosApi.getMyPhotos({ page: pageParam, size: MY_PHOTOS_PAGE_SIZE }),
        initialPageParam: 0,
        getNextPageParam: (lastPage) =>
            lastPage.last ? undefined : lastPage.number + 1,
        enabled: activeTab === 'photos',
    });

    const {
        data: myLikedFramesData,
        isLoading: isMyLikedFramesLoading,
        isError: isMyLikedFramesError,
        fetchNextPage: fetchNextLikedFramesPage,
        hasNextPage: hasNextLikedFramesPage,
        isFetchingNextPage: isFetchingNextLikedFramesPage,
    } = useInfiniteQuery({
        queryKey: ['users', 'me', 'likes', 'frames', { size: MY_LIKED_FRAMES_PAGE_SIZE }],
        queryFn: ({ pageParam }) =>
            framesApi.getLikedFrames({ page: pageParam, size: MY_LIKED_FRAMES_PAGE_SIZE }),
        initialPageParam: 0,
        getNextPageParam: (lastPage) =>
            lastPage.last ? undefined : lastPage.number + 1,
        enabled: activeTab === 'likes' && likesSubTab === 'frames',
    });

    const {
        data: myLikedAssetsData,
        isLoading: isMyLikedAssetsLoading,
        isError: isMyLikedAssetsError,
        fetchNextPage: fetchNextLikedAssetsPage,
        hasNextPage: hasNextLikedAssetsPage,
        isFetchingNextPage: isFetchingNextLikedAssetsPage,
    } = useInfiniteQuery({
        queryKey: ['users', 'me', 'likes', 'assets', { size: MY_LIKED_ASSETS_PAGE_SIZE }],
        queryFn: ({ pageParam }) =>
            assetsApi.getLikedAssets({ page: pageParam, size: MY_LIKED_ASSETS_PAGE_SIZE }),
        initialPageParam: 0,
        getNextPageParam: (lastPage) =>
            lastPage.last ? undefined : lastPage.number + 1,
        enabled: activeTab === 'likes' && likesSubTab === 'stickers',
    });

    const sentinelRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const el = sentinelRef.current;
        if (!el) return;

        if (activeTab === 'frames') {
            if (!hasNextPage || isFetchingNextPage) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting) fetchNextPage();
                },
                { threshold: 0.1 },
            );
            observer.observe(el);
            return () => observer.disconnect();
        }

        if (activeTab === 'photos') {
            if (!hasNextPhotosPage || isFetchingNextPhotosPage) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting) fetchNextPhotosPage();
                },
                { threshold: 0.1 },
            );
            observer.observe(el);
            return () => observer.disconnect();
        }

        if (activeTab === 'likes' && likesSubTab === 'frames') {
            if (!hasNextLikedFramesPage || isFetchingNextLikedFramesPage) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting) fetchNextLikedFramesPage();
                },
                { threshold: 0.1 },
            );
            observer.observe(el);
            return () => observer.disconnect();
        }

        if (activeTab === 'likes' && likesSubTab === 'stickers') {
            if (!hasNextLikedAssetsPage || isFetchingNextLikedAssetsPage) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    if (entries[0].isIntersecting) fetchNextLikedAssetsPage();
                },
                { threshold: 0.1 },
            );
            observer.observe(el);
            return () => observer.disconnect();
        }
    }, [
        activeTab,
        likesSubTab,
        hasNextPage,
        isFetchingNextPage,
        fetchNextPage,
        hasNextPhotosPage,
        isFetchingNextPhotosPage,
        fetchNextPhotosPage,
        hasNextLikedFramesPage,
        isFetchingNextLikedFramesPage,
        fetchNextLikedFramesPage,
        hasNextLikedAssetsPage,
        isFetchingNextLikedAssetsPage,
        fetchNextLikedAssetsPage,
    ]);

    const profileName = me?.nickname ?? '';
    const profileImage = me?.imageUrl || '/logo.png';

    const myPhotos = (myPhotosData?.pages ?? [])
        .flatMap((p) => p.content)
        .map((p) => ({
            id: p.id,
            image: p.imageUrl,
            isPhoto: true,
        }));

    const myFrames = (myFramesData?.pages ?? [])
        .flatMap((p) => p.content)
        .map((f) => ({
            id: f.id,
            image: f.imageUrl,
            shareId: f.shareId,
        }));

    const myLikedFrames = (myLikedFramesData?.pages ?? [])
        .flatMap((p) => p.content)
        .map((f) => ({
            id: f.id,
            image: f.imageUrl,
            shareId: f.shareId,
        }));
    const myLikedStickers = (myLikedAssetsData?.pages ?? [])
        .flatMap((p) => p.content)
        .map((a) => ({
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
                <div className="absolute top-0 left-0 right-0 p-5 flex justify-end items-center z-10">
                    <button
                        onClick={() => setIsSettingsModalOpen(true)}
                        className="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 transition-colors"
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
                                className="w-full h-full object-contain p-4"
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

                    <div className="w-full px-4 mt-6">
                        <Button
                            onClick={onManageFrames}
                            className="w-full bg-gray-50 text-[#1A1A1A] font-bold rounded-2xl py-6 shadow-sm border border-gray-100 transition-colors"
                        >
                            <Settings2 size={18} className="mr-2" />
                            내 제작소 관리
                        </Button>
                    </div>
                </div>
            </div>

            <div className="sticky top-0 bg-white z-30 border-t border-gray-100">
                <div className="flex px-6">
                    <TabButton label="내 사진" isActive={activeTab === 'photos'} onClick={() => setActiveTab('photos')} />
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
                                                className="w-full h-full object-cover transition-transform duration-500"
                                                referrerPolicy="no-referrer"
                                            />
                                        )}
                                        <div className="absolute inset-0 bg-black/0 transition-colors" />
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

                            {activeTab === 'frames' && hasNextPage && (
                                <div
                                    ref={sentinelRef}
                                    className="col-span-full flex items-center justify-center py-6"
                                >
                                    {isFetchingNextPage ? (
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
                onManageFrames={onManageFrames}
            />

            {me && (
                <ProfileEditSheet
                    isOpen={isProfileEditSheetOpen}
                    onClose={() => setIsProfileEditSheetOpen(false)}
                    user={me}
                />
            )}
        </div>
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