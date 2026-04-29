import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Settings, MoreVertical, ChevronLeft, Grid, Heart, ImageIcon, X, ChevronRight, Bookmark, Settings2, Pencil, Camera, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ALL_FRAMES } from '../home/HomeView';
import { useRouter } from 'next/navigation';
import { ScrollArea } from '../ui/scroll-area';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { usersApi } from '@/lib/api/users';
import { filesApi, uploadToPresignedUrl } from '@/lib/api/files';
import { compressProfileImage } from '@/lib/image/compress';
import {
  getErrorMessage,
  getNicknameReasonMessage,
} from '@/lib/api/errorMessages';
import type { User } from '@/lib/api/types';
import { useDebouncedValue } from '@/hooks/common/useDebouncedValue';

const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const PROFILE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const PROFILE_IMAGE_ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export default function MyPageView({ 
  likedFrames, 
  toggleLike, 
  onUseFrame,
  onManageFrames,
  onLogout
}: { 
  likedFrames: number[], 
  toggleLike: (id: number, e?: React.MouseEvent) => void,
  onUseFrame: (frame: any) => void,
  onManageFrames?: () => void,
  onLogout?: () => void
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

  const profileName = me?.nickname ?? '';
  const profileImage = me?.imageUrl || '/logo.png';

  // Use real data where possible
  const myPhotos = Array.from({ length: 9 }).map((_, i) => ({
    id: `p${i}`,
    image: `https://picsum.photos/seed/photo${i + 50}/400/600`,
    isPhoto: true
  }));
  const myFrames = ALL_FRAMES.slice(0, 9);
  const myLikedFrames = ALL_FRAMES.filter(f => likedFrames.includes(f.id));
  const myLikedStickers = [
    { id: 's1', image: '⭐', isSticker: true },
    { id: 's2', image: '💖', isSticker: true },
    { id: 's3', image: '🔥', isSticker: true },
  ];

  const displayItems = activeTab === 'photos' 
    ? myPhotos 
    : (activeTab === 'frames' 
      ? myFrames 
      : (likesSubTab === 'frames' ? myLikedFrames : myLikedStickers));

  return (
    <div className="h-full flex flex-col bg-white overflow-y-auto scrollbar-hide">
      {/* Top Profile Section */}
      <div className="relative pb-8 pt-10">
        {/* Top Actions */}
        <div className="absolute top-0 left-0 right-0 p-5 flex justify-end items-center z-10">
          <button 
            onClick={() => setIsSettingsModalOpen(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 transition-colors"
          >
            <MoreVertical size={24} />
          </button>
        </div>

        {/* Profile Info */}
        <div className="relative flex flex-col items-center px-6">
          <button
            type="button"
            onClick={() => setIsProfileEditSheetOpen(true)}
            disabled={isMePending || isMeError}
            className="w-32 h-32 rounded-full p-1 bg-white shadow-xl z-20 cursor-pointer relative group disabled:cursor-default"
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-surface flex items-center justify-center relative">
              {/* 외부 OAuth 이미지(k.kakaocdn 등) hotlink 차단 회피 */}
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

          {/* Manage Frames Button */}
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

      {/* Tabs */}
      <div className="sticky top-0 bg-white z-30 border-t border-gray-100">
        <div className="flex px-6">
          <TabButton 
            label="내 사진" 
            isActive={activeTab === 'photos'} 
            onClick={() => setActiveTab('photos')} 
          />
          <TabButton 
            label="내 프레임" 
            isActive={activeTab === 'frames'} 
            onClick={() => setActiveTab('frames')} 
          />
          <TabButton 
            label="좋아요" 
            isActive={activeTab === 'likes'} 
            onClick={() => setActiveTab('likes')} 
          />
        </div>
      </div>

      {/* Grid Content */}
      {activeTab === 'likes' && (
        <div className="bg-white px-6 pb-2 border-b border-gray-50 flex gap-2">
          <button 
            onClick={() => setLikesSubTab('frames')}
            className={cn(
              "px-4 py-2 rounded-full text-xs font-bold transition-all",
              likesSubTab === 'frames' 
                ? "bg-cotton-pink text-white shadow-sm" 
                : "bg-gray-50 text-gray-400"
            )}
          >
            프레임
          </button>
          <button 
            onClick={() => setLikesSubTab('stickers')}
            className={cn(
              "px-4 py-2 rounded-full text-xs font-bold transition-all",
              likesSubTab === 'stickers' 
                ? "bg-cotton-pink text-white shadow-sm" 
                : "bg-gray-50 text-gray-400"
            )}
          >
            스티커
          </button>
        </div>
      )}
      <div className="p-1 min-h-[400px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className={cn(
              "grid gap-1",
              displayItems.length > 0 ? "grid-cols-3" : "grid-cols-1"
            )}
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
                      router.push('/frames/' + (item.shareId || item.id));
                    }
                  }}
                  className={cn(
                    "aspect-[3/4] bg-gray-100 overflow-hidden relative group rounded-lg",
                    (!item.isPhoto && !item.isSticker) && "cursor-pointer"
                  )}
                >
                  {item.isSticker ? (
                    <div className="w-full h-full bg-surface flex items-center justify-center text-4xl">
                      {item.image}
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
                  아직 {activeTab === 'photos' ? '촬영한 사진이' : (activeTab === 'frames' ? '제작한 프레임이' : (likesSubTab === 'frames' ? '좋아요한 프레임이' : '좋아요한 스티커가'))} 없어요
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Spacing for Nav */}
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

function ProfileEditSheet({
  isOpen,
  onClose,
  user,
}: {
  isOpen: boolean;
  onClose: () => void;
  user: User;
}) {
  const queryClient = useQueryClient();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [tempName, setTempName] = useState(user.nickname);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const debouncedName = useDebouncedValue(tempName.trim(), 400);
  const isNameUnchanged = debouncedName === user.nickname;

  useEffect(() => {
    if (isOpen) {
      setTempName(user.nickname);
      setSubmitError(null);
      setImageError(null);
      setPendingImageUrl(null);
    }
  }, [isOpen, user.nickname]);

  const checkQuery = useQuery({
    queryKey: ['user', 'check-nickname', debouncedName],
    queryFn: () => usersApi.checkNickname(debouncedName),
    enabled: isOpen && debouncedName.length > 0 && !isNameUnchanged,
    retry: false,
    staleTime: 30_000,
  });

  const updateMutation = useMutation({
    mutationFn: (req: { nickname?: string; imageUrl?: string }) =>
      usersApi.updateMe(req),
    onSuccess: (updated) => {
      queryClient.setQueryData(['user', 'me'], updated);
      queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
      onClose();
    },
    onError: (err) => {
      setSubmitError(getErrorMessage(err));
    },
  });

  const handleImagePick = () => {
    if (isUploadingImage || updateMutation.isPending) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageError(null);

    if (!PROFILE_IMAGE_ALLOWED_TYPES.has(file.type)) {
      setImageError('JPG, PNG, WebP 형식의 이미지만 업로드할 수 있어요.');
      return;
    }
    if (file.size > PROFILE_IMAGE_MAX_BYTES) {
      setImageError('이미지 용량은 5MB 이하여야 해요.');
      return;
    }

    setIsUploadingImage(true);
    try {
      const compressed = await compressProfileImage(file);
      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl(
        'PROFILES',
        compressed.type,
      );
      await uploadToPresignedUrl(presignedUrl, compressed);
      setPendingImageUrl(fileUrl);
    } catch (err) {
      setImageError(getErrorMessage(err));
    } finally {
      setIsUploadingImage(false);
    }
  };

  const isPendingDebounce = tempName.trim() !== debouncedName;
  const reasonMessage = checkQuery.data
    ? getNicknameReasonMessage(checkQuery.data.reason)
    : null;
  const showAvailable =
    !isNameUnchanged &&
    !isPendingDebounce &&
    checkQuery.data?.available === true;
  const showUnavailable =
    !isNameUnchanged &&
    !isPendingDebounce &&
    checkQuery.data?.available === false;
  const checkErrorMessage = checkQuery.isError
    ? getErrorMessage(checkQuery.error)
    : null;

  const previewImage =
    pendingImageUrl ?? user.imageUrl ?? '/logo.png';
  const hasImageChange = pendingImageUrl !== null;
  const isNameValid =
    !isNameUnchanged &&
    !isPendingDebounce &&
    !checkQuery.isFetching &&
    checkQuery.data?.available === true;

  const canSubmit =
    !updateMutation.isPending &&
    !isUploadingImage &&
    (hasImageChange || isNameValid) &&
    (isNameUnchanged || isNameValid);

  const handleSave = () => {
    if (!canSubmit) return;
    setSubmitError(null);
    const payload: { nickname?: string; imageUrl?: string } = {};
    if (!isNameUnchanged) payload.nickname = debouncedName;
    if (hasImageChange && pendingImageUrl) payload.imageUrl = pendingImageUrl;
    updateMutation.mutate(payload);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="absolute inset-0 z-[100] pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[32px] shadow-2xl pointer-events-auto flex flex-col overflow-hidden max-h-[90vh]"
          >
            <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mt-4 mb-2" />

            <header className="px-6 py-4 flex items-center justify-between border-b border-gray-50">
              <h2 className="text-xl font-black text-raccoon-dark">프로필 수정</h2>
              <button onClick={onClose} className="p-2 -mr-2 text-gray-400">
                <X size={24} />
              </button>
            </header>

            <div className="p-8 space-y-8 overflow-y-auto">
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={handleImagePick}
                  disabled={isUploadingImage || updateMutation.isPending}
                  className="relative w-24 h-24 rounded-full overflow-hidden bg-surface border-4 border-white shadow-lg group disabled:cursor-default"
                >
                  {/* 외부 OAuth 이미지(k.kakaocdn 등) hotlink 차단 회피 */}
                  <img
                    src={previewImage}
                    alt="profile"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    {isUploadingImage ? (
                      <Loader2 size={24} className="animate-spin" />
                    ) : (
                      <Camera size={20} />
                    )}
                  </div>
                  {isUploadingImage && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                      <Loader2 size={24} className="animate-spin" />
                    </div>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={PROFILE_IMAGE_ACCEPT}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleImagePick}
                  disabled={isUploadingImage || updateMutation.isPending}
                  className="text-xs font-bold text-cotton-pink disabled:text-gray-300"
                >
                  프로필 사진 변경
                </button>
                {imageError && (
                  <p className="text-xs font-medium text-red-500">{imageError}</p>
                )}
              </div>

              <div className="space-y-3">
                <label className="text-sm font-bold text-gray-400 ml-1">닉네임</label>
                <div className="relative">
                  <Input
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    className="h-14 bg-gray-50 border-none rounded-2xl px-5 pr-12 font-bold text-raccoon-dark focus-visible:ring-cotton-pink"
                    placeholder="닉네임을 입력하세요"
                    maxLength={12}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    {(isPendingDebounce || checkQuery.isFetching) && !isNameUnchanged && (
                      <Loader2 size={20} className="text-gray-300 animate-spin" />
                    )}
                    {showAvailable && (
                      <Check size={20} className="text-cotton-pink" />
                    )}
                    {showUnavailable && (
                      <X size={20} className="text-red-500" />
                    )}
                  </div>
                </div>
                <div className="ml-1 min-h-[18px] text-xs font-medium">
                  {showAvailable && (
                    <span className="text-cotton-pink">사용 가능한 닉네임이에요</span>
                  )}
                  {showUnavailable && reasonMessage && (
                    <span className="text-red-500">{reasonMessage}</span>
                  )}
                  {showUnavailable && !reasonMessage && (
                    <span className="text-red-500">사용할 수 없는 닉네임이에요</span>
                  )}
                  {checkErrorMessage && !isNameUnchanged && (
                    <span className="text-red-500">{checkErrorMessage}</span>
                  )}
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                  {submitError}
                </div>
              )}

              <Button
                onClick={handleSave}
                disabled={!canSubmit}
                className="w-full h-14 cotton-gradient text-white font-bold rounded-2xl shadow-lg shadow-cotton-pink/20 mt-4 disabled:opacity-50 disabled:shadow-none"
              >
                {updateMutation.isPending ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  '저장하기'
                )}
              </Button>
            </div>

            <div className="h-10" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function TabButton({ label, isActive, onClick }: { label: string, isActive: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex-1 py-4 text-sm font-black transition-colors relative",
        isActive ? "text-raccoon-dark" : "text-gray-400"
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

function SettingsModal({ 
  isOpen, 
  onClose, 
  onLogout,
  onManageFrames
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  onLogout?: () => void,
  onManageFrames?: () => void
}) {
  const [currentView, setCurrentView] = useState<'menu' | 'terms' | 'privacy' | 'support' | 'delete'>('menu');

  // Reset view when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setCurrentView('menu');
    }
  }, [isOpen]);

  const renderContent = () => {
    switch (currentView) {
      case 'terms':
        return (
          <div className="flex flex-col h-full">
            <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
              <button onClick={() => setCurrentView('menu')} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-raccoon-dark">이용약관</h2>
            </header>
            <ScrollArea className="flex-1 p-6">
              <div className="text-sm text-gray-600 leading-relaxed space-y-4">
                <p className="font-bold text-gray-800">제1조 (목적)</p>
                <p>이 약관은 PHOSOM 서비스의 이용조건 및 절차에 관한 사항을 규정함을 목적으로 합니다.</p>
                <p className="font-bold text-gray-800 mt-4">제2조 (약관의 효력)</p>
                <p>본 약관은 서비스를 이용하고자 하는 모든 회원에 대하여 그 효력을 발생합니다. 회사는 본 약관의 내용을 회원이 쉽게 알 수 있도록 서비스 초기 화면에 게시합니다.</p>
              </div>
            </ScrollArea>
          </div>
        );
      case 'privacy':
        return (
          <div className="flex flex-col h-full">
            <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
              <button onClick={() => setCurrentView('menu')} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-raccoon-dark">개인정보 처리 방침</h2>
            </header>
            <ScrollArea className="flex-1 p-6">
              <div className="text-sm text-gray-600 leading-relaxed space-y-4">
                <p className="font-bold text-gray-800">1. 수집하는 개인정보 항목</p>
                <p>회사는 회원가입, 원활한 고객상담, 각종 서비스의 제공을 위해 아래와 같은 개인정보를 수집하고 있습니다.</p>
              </div>
            </ScrollArea>
          </div>
        );
      case 'support':
        return (
          <div className="flex flex-col h-full">
            <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
              <button onClick={() => setCurrentView('menu')} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-raccoon-dark">고객센터</h2>
            </header>
            <ScrollArea className="flex-1 p-6">
              <div className="text-sm text-gray-600 leading-relaxed space-y-6">
                <div>
                  <p className="font-bold text-gray-800 mb-1">이메일 문의</p>
                  <p>support@phosom.com</p>
                </div>
              </div>
            </ScrollArea>
          </div>
        );
      case 'delete':
        return (
          <div className="flex flex-col h-full">
            <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
              <button onClick={() => setCurrentView('menu')} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                <ChevronLeft size={20} />
              </button>
              <h2 className="text-lg font-bold text-raccoon-dark">회원탈퇴</h2>
            </header>
            <div className="flex-1 p-6 flex flex-col">
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-800 mb-2">정말 탈퇴하시겠습니까?</h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  탈퇴 시 작성하신 프레임과 모든 활동 내역이 삭제되며, 복구할 수 없습니다.
                </p>
              </div>
              <div className="flex gap-3 mt-auto">
                <Button onClick={() => setCurrentView('menu')} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl h-12 border-none">
                  취소
                </Button>
                <Button onClick={() => { onClose(); onLogout?.(); }} className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl h-12 border-none">
                  탈퇴하기
                </Button>
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className="flex flex-col h-full">
            <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 shrink-0">
              <h2 className="text-lg font-bold text-raccoon-dark">설정</h2>
              <button onClick={onClose} className="p-2 -mr-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
                <X size={20} />
              </button>
            </header>
            <ScrollArea className="flex-1 p-4">
              <div className="flex flex-col gap-1">
                <SettingItem 
                  title="내 제작소 관리" 
                  onClick={() => { onClose(); onManageFrames?.(); }} 
                />
                <SettingItem title="이용약관" onClick={() => setCurrentView('terms')} />
                <SettingItem title="개인정보 처리 방침" onClick={() => setCurrentView('privacy')} />
                <SettingItem title="고객센터" onClick={() => setCurrentView('support')} />
                <div className="h-px bg-gray-100 my-2 mx-2" />
                <SettingItem title="로그아웃" onClick={() => { onClose(); onLogout?.(); }} className="text-red-500" />
                <SettingItem title="회원탈퇴" onClick={() => setCurrentView('delete')} className="text-red-500" />
              </div>
            </ScrollArea>
          </div>
        );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div key="settings-modal" className="absolute inset-0 z-[60] pointer-events-none">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
          />
          <div className="absolute inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-6 pointer-events-none">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-md pointer-events-auto flex flex-col overflow-hidden h-[80vh] sm:h-[600px]"
            >
              {renderContent()}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SettingItem({ title, onClick, className }: { title: string, onClick: () => void, className?: string }) {
  return (
    <button 
      onClick={onClick} 
      className={cn("flex items-center justify-between p-4 rounded-xl transition-colors text-left font-medium w-full", className)}
    >
      <span>{title}</span>
      <ChevronRight size={16} className={cn("text-gray-400", className && "text-current opacity-50")} />
    </button>
  );
}
