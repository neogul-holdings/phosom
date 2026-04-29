'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { filesApi, uploadToPresignedUrl } from '@/lib/api/files';
import {
  getErrorMessage,
  getNicknameReasonMessage,
} from '@/lib/api/errorMessages';
import type { User } from '@/lib/api/types';
import { usersApi } from '@/lib/api/users';
import { compressProfileImage } from '@/lib/image/compress';
import { useDebouncedValue } from '@/hooks/common/useDebouncedValue';

export const PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const PROFILE_IMAGE_ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export type NicknameStatus =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'available' }
  | { kind: 'unavailable'; message: string }
  | { kind: 'error'; message: string };

export function useProfileEdit(
  user: User,
  isOpen: boolean,
  onClose: () => void,
) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tempName, setTempName] = useState(user.nickname);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const debouncedName = useDebouncedValue(tempName.trim(), 400);
  const isNameUnchanged = debouncedName === user.nickname;
  const isPendingDebounce = tempName.trim() !== debouncedName;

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
    onError: (err) => setSubmitError(getErrorMessage(err)),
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

  const nicknameStatus = computeNicknameStatus({
    isOpen,
    isNameUnchanged,
    isPendingDebounce,
    isFetching: checkQuery.isFetching,
    data: checkQuery.data,
    isError: checkQuery.isError,
    error: checkQuery.error,
  });

  const previewImage = pendingImageUrl ?? user.imageUrl ?? '/logo.png';
  const hasImageChange = pendingImageUrl !== null;
  const isNameValid = nicknameStatus.kind === 'available';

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

  return {
    tempName,
    setTempName,
    nicknameStatus,
    fileInputRef,
    previewImage,
    isUploadingImage,
    imageError,
    handleImagePick,
    handleFileChange,
    submitError,
    canSubmit,
    isSaving: updateMutation.isPending,
    handleSave,
  };
}

function computeNicknameStatus(input: {
  isOpen: boolean;
  isNameUnchanged: boolean;
  isPendingDebounce: boolean;
  isFetching: boolean;
  data: { available: boolean; reason: string | null } | undefined;
  isError: boolean;
  error: unknown;
}): NicknameStatus {
  if (!input.isOpen || input.isNameUnchanged) return { kind: 'idle' };
  if (input.isPendingDebounce || input.isFetching) return { kind: 'pending' };
  if (input.isError) {
    return { kind: 'error', message: getErrorMessage(input.error) };
  }
  if (!input.data) return { kind: 'idle' };
  if (input.data.available) return { kind: 'available' };
  const reason = getNicknameReasonMessage(input.data.reason);
  return { kind: 'unavailable', message: reason ?? '사용할 수 없는 닉네임이에요' };
}
