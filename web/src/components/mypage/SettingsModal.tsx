'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/auth/useAuth';
import { getErrorMessage } from '@/lib/api/errorMessages';
import { usersApi } from '@/lib/api/users';
import { cn } from '@/lib/utils';
import { PrivacyPolicyContent } from '@/components/common/PrivacyPolicyContent';

type View = 'menu' | 'terms' | 'privacy' | 'support' | 'delete';

export function SettingsModal({
  isOpen,
  onClose,
  onLogout,
}: {
  isOpen: boolean;
  onClose: () => void;
  onLogout?: () => void;
}) {
  const [currentView, setCurrentView] = useState<View>('menu');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const { withdraw } = useAuth();

  const withdrawMutation = useMutation({
    mutationFn: withdraw,
    onError: (err) => {
      const message = getErrorMessage(err);
      setWithdrawError(message);
      // 모달이 어떤 이유로 닫혀도 사용자가 볼 수 있도록 토스트도 함께
      toast.error(message);
    },
  });

  useEffect(() => {
    if (isOpen) {
      setCurrentView('menu');
      setWithdrawError(null);
    }
  }, [isOpen]);

  const renderContent = () => {
    switch (currentView) {
      case 'terms':
        return (
          <SimpleDoc onBack={() => setCurrentView('menu')} title="이용약관">
            <p className="font-bold text-gray-800">제1조 (목적)</p>
            <p>이 약관은 PHOSOM 서비스의 이용조건 및 절차에 관한 사항을 규정함을 목적으로 합니다.</p>
            <p className="font-bold text-gray-800 mt-4">제2조 (약관의 효력)</p>
            <p>본 약관은 서비스를 이용하고자 하는 모든 회원에 대하여 그 효력을 발생합니다. 회사는 본 약관의 내용을 회원이 쉽게 알 수 있도록 서비스 초기 화면에 게시합니다.</p>
          </SimpleDoc>
        );
      case 'privacy':
        return (
          <SimpleDoc onBack={() => setCurrentView('menu')} title="개인정보 처리 방침">
            <PrivacyPolicyContent />
          </SimpleDoc>
        );
      case 'support':
        return (
          <SimpleDoc onBack={() => setCurrentView('menu')} title="고객센터">
            <div>
              <p className="font-bold text-gray-800 mb-1">이메일 문의</p>
              <p>support@phosom.com</p>
            </div>
          </SimpleDoc>
        );
      case 'delete':
        return (
          <WithdrawConfirm
            onBack={() => setCurrentView('menu')}
            onConfirm={() => withdrawMutation.mutate()}
            isPending={withdrawMutation.isPending}
            errorMessage={withdrawError}
          />
        );
      default:
        return (
          <SettingsMenu
            onClose={onClose}
            onLogout={onLogout}
            onTerms={() => setCurrentView('terms')}
            onPrivacy={() => setCurrentView('privacy')}
            onSupport={() => setCurrentView('support')}
            onDelete={() => setCurrentView('delete')}
          />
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

function SettingsMenu({
  onClose,
  onLogout,
  onTerms,
  onPrivacy,
  onSupport,
  onDelete,
}: {
  onClose: () => void;
  onLogout?: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
  onSupport: () => void;
  onDelete: () => void;
}) {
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
          <SettingItem title="이용약관" onClick={onTerms} />
          <SettingItem title="개인정보 처리 방침" onClick={onPrivacy} />
          <SettingItem title="고객센터" onClick={onSupport} />
          <div className="h-px bg-gray-100 my-2 mx-2" />
          <SettingItem title="로그아웃" onClick={() => { onClose(); onLogout?.(); }} className="text-red-500" />
          <SettingItem title="회원탈퇴" onClick={onDelete} className="text-red-500" />
        </div>
      </ScrollArea>
    </div>
  );
}

function SimpleDoc({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col h-full">
      <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
        <button onClick={onBack} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
          <ChevronLeft size={20} />
        </button>
        <h2 className="text-lg font-bold text-raccoon-dark">{title}</h2>
      </header>
      <ScrollArea className="flex-1 p-6">
        <div className="text-sm text-gray-600 leading-relaxed space-y-4">
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}

function WithdrawConfirm({
  onBack,
  onConfirm,
  isPending,
  errorMessage,
}: {
  onBack: () => void;
  onConfirm: () => void;
  isPending: boolean;
  errorMessage: string | null;
}) {
  const { data: me } = useQuery({
    queryKey: ['user', 'me'],
    queryFn: usersApi.getMe,
  });
  const nickname = me?.nickname ?? '';
  const [confirmInput, setConfirmInput] = useState('');
  const canConfirm = nickname.length > 0 && confirmInput.trim() === nickname;

  return (
    <div className="flex flex-col h-full">
      <header className="h-16 px-6 flex items-center border-b border-gray-100 shrink-0">
        <button onClick={onBack} className="mr-4 p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500" disabled={isPending}>
          <ChevronLeft size={20} />
        </button>
        <h2 className="text-lg font-bold text-raccoon-dark">회원탈퇴</h2>
      </header>
      <div className="flex-1 p-6 flex flex-col">
        <div className="flex-1">
          <h3 className="text-lg font-bold text-gray-800 mb-2">정말 탈퇴하시겠습니까?</h3>
          <p className="text-sm text-gray-500 leading-relaxed mb-5">
            탈퇴 시 작성하신 프레임과 모든 활동 내역이 삭제되며, 복구할 수 없습니다.
          </p>
          <div className="rounded-xl bg-gray-50 px-4 py-3 mb-2">
            <p className="text-xs text-gray-500 mb-1">본인 확인을 위해 닉네임을 입력해 주세요.</p>
            <p className="text-sm font-bold text-raccoon-dark">{nickname}</p>
          </div>
          <Input
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            placeholder="닉네임 입력"
            disabled={isPending || nickname.length === 0}
            autoComplete="off"
            spellCheck={false}
          />
          {errorMessage && (
            <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
              {errorMessage}
            </div>
          )}
        </div>
        <div className="flex gap-3 mt-auto">
          <Button onClick={onBack} disabled={isPending} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl h-12 border-none">
            취소
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isPending || !canConfirm}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl h-12 border-none disabled:opacity-60"
          >
            {isPending ? <Loader2 size={18} className="animate-spin" /> : '탈퇴하기'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function SettingItem({
  title,
  onClick,
  className,
}: {
  title: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center justify-between p-4 rounded-xl transition-colors text-left font-medium w-full',
        className,
      )}
    >
      <span>{title}</span>
      <ChevronRight size={16} className={cn('text-gray-400', className && 'text-current opacity-50')} />
    </button>
  );
}
