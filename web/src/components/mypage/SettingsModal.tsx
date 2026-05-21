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
            <div className="space-y-6">
              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제1조 (목적)</h3>
                <p>본 약관은 PHOSOM(이하 "회사")이 제공하는 서비스 및 관련 제반 서비스의 이용과 관련하여 회사와 회원과의 권리, 의무 및 책임사항, 기타 필요한 사항을 규정함을 목적으로 합니다.</p>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제2조 (용어의 정의)</h3>
                <p>1. "서비스"라 함은 회사가 제공하는 사진 편집, 프레임 제작, 공유 등의 제반 기능을 의미합니다.</p>
                <p>2. "회원"이라 함은 회사의 서비스에 접속하여 이 약관에 따라 회사와 이용계약을 체결하고 회사가 제공하는 서비스를 이용하는 고객을 의미합니다.</p>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제3조 (약관의 효력 및 변경)</h3>
                <p>1. 본 약관은 회원이 쉽게 알 수 있도록 서비스 화면에 게시함으로써 효력이 발생합니다.</p>
                <p>2. 회사는 관련 법령을 위배하지 않는 범위에서 본 약관을 개정할 수 있으며, 변경된 약관은 적용일자 7일 전부터 공지합니다.</p>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제4조 (회원의 의무)</h3>
                <p>회원은 다음 행위를 하여서는 안 됩니다.</p>
                <ul className="list-disc ml-4 space-y-1">
                  <li>타인의 정보 도용</li>
                  <li>회사가 게시한 정보의 변경</li>
                  <li>회사가 정한 정보 이외의 정보(컴퓨터 프로그램 등)의 송신 또는 게시</li>
                  <li>회사와 기타 제3자의 저작권 등 지적재산권에 대한 침해</li>
                  <li>회사 및 기타 제3자의 명예를 손상시키거나 업무를 방해하는 행위</li>
                </ul>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제5조 (게시물의 저작권)</h3>
                <p>1. 회원이 서비스 내에 게시한 게시물의 저작권은 해당 게시물의 저작자에게 귀속됩니다.</p>
                <p>2. 회원은 자신이 제작한 프레임이나 사진이 제3자의 저작권을 침해하지 않도록 해야 하며, 이와 관련한 모든 책임은 회원 본인에게 있습니다.</p>
                <p>3. 회사는 서비스의 운영, 홍보 등을 위해 필요한 범위 내에서 회원의 게시물을 이용할 수 있습니다.</p>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제6조 (서비스 이용 제한 및 중단)</h3>
                <p>1. 회사는 천재지변, 서비스 설비의 보수, 점검, 교체 및 고장 등 부득이한 사유가 발생한 경우에는 서비스의 제공을 일시적으로 중단할 수 있습니다.</p>
                <p>2. 회원이 본 약관의 의무를 위반하거나 서비스의 정상적인 운영을 방해하는 경우, 회사는 이용을 제한할 수 있습니다.</p>
              </section>

              <section>
                <h3 className="font-bold text-gray-800 text-base mb-2">제7조 (책임 제한)</h3>
                <p>1. 회사는 천재지변 또는 이에 준하는 불가항력으로 인하여 서비스를 제공할 수 없는 경우에는 서비스 제공에 관한 책임이 면제됩니다.</p>
                <p>2. 회사는 회원의 귀책사유로 인한 서비스 이용의 장애에 대하여는 책임을 지지 않습니다.</p>
              </section>
            </div>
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
              <p>phosom201@ouor.in</p>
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
