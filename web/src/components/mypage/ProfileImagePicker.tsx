'use client';

import type { RefObject } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { PROFILE_IMAGE_ACCEPT } from '@/hooks/mypage/useProfileEdit';

export function ProfileImagePicker({
  previewImage,
  isUploading,
  disabled,
  fileInputRef,
  onPick,
  onFileChange,
  errorMessage,
}: {
  previewImage: string;
  isUploading: boolean;
  disabled: boolean;
  fileInputRef: RefObject<HTMLInputElement>;
  onPick: () => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  errorMessage: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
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
          {isUploading ? (
            <Loader2 size={24} className="animate-spin" />
          ) : (
            <Camera size={20} />
          )}
        </div>
        {isUploading && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
            <Loader2 size={24} className="animate-spin" />
          </div>
        )}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept={PROFILE_IMAGE_ACCEPT}
        onChange={onFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
        className="text-xs font-bold text-cotton-pink disabled:text-gray-300"
      >
        프로필 사진 변경
      </button>
      {errorMessage && (
        <p className="text-xs font-medium text-red-500">{errorMessage}</p>
      )}
    </div>
  );
}
