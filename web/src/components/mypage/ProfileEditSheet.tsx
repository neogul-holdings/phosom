'use client';

import { motion, AnimatePresence } from 'motion/react';
import { Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useProfileEdit } from '@/hooks/mypage/useProfileEdit';
import type { User } from '@/lib/api/types';
import { NicknameField } from './NicknameField';
import { ProfileImagePicker } from './ProfileImagePicker';

export function ProfileEditSheet({
  isOpen,
  onClose,
  user,
}: {
  isOpen: boolean;
  onClose: () => void;
  user: User;
}) {
  const edit = useProfileEdit(user, isOpen, onClose);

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
              <ProfileImagePicker
                previewImage={edit.previewImage}
                isUploading={edit.isUploadingImage}
                disabled={edit.isUploadingImage || edit.isSaving}
                fileInputRef={edit.fileInputRef}
                onPick={edit.handleImagePick}
                onFileChange={edit.handleFileChange}
                errorMessage={edit.imageError}
              />

              <NicknameField
                value={edit.tempName}
                onChange={edit.setTempName}
                status={edit.nicknameStatus}
              />

              {edit.submitError && (
                <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                  {edit.submitError}
                </div>
              )}

              <Button
                onClick={edit.handleSave}
                disabled={!edit.canSubmit}
                className="w-full h-14 cotton-gradient text-white font-bold rounded-2xl shadow-lg shadow-cotton-pink/20 mt-4 disabled:opacity-50 disabled:shadow-none"
              >
                {edit.isSaving ? (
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
