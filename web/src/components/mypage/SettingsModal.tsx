'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/auth/useAuth';
import { getErrorMessage } from '@/lib/api/errorMessages';
import { cn } from '@/lib/utils';

type View = 'menu' | 'terms' | 'privacy' | 'support' | 'delete';

export function SettingsModal({
  isOpen,
  onClose,
  onLogout,
  onManageFrames,
}: {
  isOpen: boolean;
  onClose: () => void;
  onLogout?: () => void;
  onManageFrames?: () => void;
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
            <p className="text-xs text-gray-400 mb-4">시행일: 2026년 4월 29일</p>
            <p>Phosom(이하 "서비스")은 사용자의 개인정보를 소중히 다루며, 「개인정보 보호법」 등 관련 법령을 준수합니다. 본 개인정보처리방침은 서비스가 어떤 정보를 수집·이용·보관·공유하는지 안내합니다.</p>

            <p className="font-bold text-gray-800 mt-6">1. 수집하는 개인정보 항목</p>

            <p className="font-semibold text-gray-700 mt-3">1.1 카카오 계정 로그인 시</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>이메일 주소</li>
              <li>프로필 이름(표시명)</li>
              <li>프로필 사진 URL</li>
              <li>카카오 계정 식별자</li>
            </ul>

            <p className="font-semibold text-gray-700 mt-3">1.2 Google 계정 로그인 시</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>이메일 주소</li>
              <li>프로필 이름(표시명)</li>
              <li>프로필 사진 URL</li>
              <li>Google 계정 식별자(Google account ID)</li>
            </ul>

            <p className="font-semibold text-gray-700 mt-3">1.3 모바일 앱 접근 권한 (Android/iOS)</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>카메라 — 프레임 슬롯 내 사진 촬영</li>
              <li>사진·미디어 라이브러리 읽기 — 갤러리에서 이미지 선택</li>
              <li>사진·미디어 라이브러리 쓰기 — 완성된 사진 저장</li>
              <li>마이크 — 동영상 촬영 시 오디오 녹음 (현재 미사용, 향후 기능 대비)</li>
            </ul>

            <p className="font-semibold text-gray-700 mt-3">1.4 서비스 이용 과정에서 자동으로 수집되는 정보</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>앱 버전, 운영체제 버전, 디바이스 모델 (오류 진단 목적)</li>
            </ul>

            <p className="font-semibold text-gray-700 mt-3">1.5 사용자가 직접 등록하는 콘텐츠</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>사용자가 제작·업로드하는 프레임(이미지 및 메타데이터)</li>
              <li>프레임에 포함된 사진 및 그래픽 요소</li>
              <li>프레임 이름, 설명, 태그</li>
              <li>촬영 후 저장한 사진 (서버에 업로드됩니다)</li>
              <li>좋아요·북마크·다운로드 기록</li>
            </ul>

            <p className="font-semibold text-gray-700 mt-3">1.6 디바이스 내 로컬 저장 데이터 (서버에 전송되지 않음)</p>
            <ul className="list-disc pl-4 mt-1 space-y-1">
              <li>로컬 프레임 프리셋</li>
              <li>사용자 스티커</li>
              <li>책갈피 목록 (서버 동기화 옵션 사용 시 제외)</li>
            </ul>

            <p className="font-bold text-gray-800 mt-6">2. 개인정보의 수집·이용 목적</p>
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden text-xs">
              <div className="flex bg-gray-50 font-semibold text-gray-700">
                <div className="flex-1 px-3 py-2 border-r border-gray-200">목적</div>
                <div className="flex-1 px-3 py-2">사용 항목</div>
              </div>
              {([
                ['회원 식별 및 로그인', '카카오 / Google 계정 정보'],
                ['서비스 제공 (프레임 업로드/공유/좋아요)', '사용자 콘텐츠, 활동 기록'],
                ['서비스 운영 및 품질 개선', '디바이스 정보, 오류 로그'],
                ['부적절한 콘텐츠 신고 처리', '사용자 식별자, 콘텐츠'],
                ['법적 의무 이행 및 분쟁 해결', '모든 항목'],
              ] as const).map(([purpose, items], i) => (
                <div key={i} className="flex border-t border-gray-200">
                  <div className="flex-1 px-3 py-2 border-r border-gray-200">{purpose}</div>
                  <div className="flex-1 px-3 py-2">{items}</div>
                </div>
              ))}
            </div>

            <p className="font-bold text-gray-800 mt-6">3. 개인정보의 보유 및 이용 기간</p>
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden text-xs">
              <div className="flex bg-gray-50 font-semibold text-gray-700">
                <div className="flex-1 px-3 py-2 border-r border-gray-200">데이터</div>
                <div className="flex-1 px-3 py-2">보유 기간</div>
              </div>
              {([
                ['회원 정보', '회원 탈퇴 시까지. 탈퇴 시 30일 이내 파기'],
                ['사용자 업로드 콘텐츠', '사용자가 직접 삭제 또는 회원 탈퇴 시'],
                ['서비스 이용 기록 (좋아요·북마크)', '회원 탈퇴 시까지'],
                ['탈퇴 후 닉네임', '30일간 재사용 불가 (동일 닉네임 도용 방지)'],
                ['법령상 보존 필요 정보', '관련 법령에서 정한 기간'],
              ] as const).map(([data, period], i) => (
                <div key={i} className="flex border-t border-gray-200">
                  <div className="flex-1 px-3 py-2 border-r border-gray-200">{data}</div>
                  <div className="flex-1 px-3 py-2">{period}</div>
                </div>
              ))}
            </div>

            <p className="font-bold text-gray-800 mt-6">4. 개인정보의 제3자 제공</p>
            <p className="mt-1">서비스는 사용자의 개인정보를 외부에 제공하지 않습니다. 다만 다음의 경우에는 예외입니다:</p>
            <ul className="list-disc pl-4 mt-2 space-y-1">
              <li>사용자가 사전에 동의한 경우</li>
              <li>법령에 의해 요구되거나, 수사·조사 목적으로 정당한 절차에 따라 요청받은 경우</li>
            </ul>

            <p className="font-bold text-gray-800 mt-6">5. 개인정보 처리 위탁</p>
            <p className="mt-1">서비스 운영을 위해 다음 업체에 일부 정보 처리를 위탁하고 있습니다:</p>
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden text-xs">
              <div className="flex bg-gray-50 font-semibold text-gray-700">
                <div className="flex-1 px-3 py-2 border-r border-gray-200">위탁업체</div>
                <div className="flex-1 px-3 py-2">위탁 내용</div>
              </div>
              {([
                ['Kakao Corp.', 'OAuth 로그인 인증'],
                ['Google LLC', 'OAuth 로그인 인증'],
                ['Cloudflare, Inc.', '이미지 파일 호스팅 (R2 Object Storage)'],
                ['Runpod Inc.', 'AI 배경 제거 처리 (이미지 일시 전송, 처리 후 즉시 파기)'],
              ] as const).map(([company, content], i) => (
                <div key={i} className="flex border-t border-gray-200">
                  <div className="flex-1 px-3 py-2 border-r border-gray-200">{company}</div>
                  <div className="flex-1 px-3 py-2">{content}</div>
                </div>
              ))}
            </div>
            <p className="mt-2">위탁업체는 서비스 제공 외 다른 목적으로 개인정보를 이용할 수 없습니다.</p>

            <p className="font-bold text-gray-800 mt-6">6. 사용자의 권리와 행사 방법</p>
            <p className="mt-1">사용자는 언제든지 다음 권리를 행사할 수 있습니다:</p>
            <ul className="list-disc pl-4 mt-2 space-y-2">
              <li><span className="font-semibold">개인정보 열람·정정·삭제:</span> 앱 내 마이페이지에서 직접 가능, 또는 아래 연락처로 요청</li>
              <li><span className="font-semibold">회원 탈퇴 (계정 삭제):</span> 앱 내 마이페이지 → 설정 → 회원탈퇴. 탈퇴 시 업로드한 콘텐츠를 포함한 모든 개인정보가 30일 이내 영구 삭제됩니다. 단, 닉네임은 도용 방지를 위해 탈퇴 후 30일간 재사용이 제한됩니다.</li>
              <li><span className="font-semibold">처리 정지 요청:</span> 아래 연락처로 요청</li>
            </ul>

            <p className="font-bold text-gray-800 mt-6">7. 쿠키 사용 안내</p>
            <p className="mt-1">서비스는 로그인 상태 유지를 위해 쿠키를 사용합니다.</p>
            <ul className="list-disc pl-4 mt-2 space-y-1">
              <li><span className="font-semibold">사용 쿠키:</span> 리프레시 토큰 (HttpOnly, Secure 속성 적용)</li>
              <li><span className="font-semibold">목적:</span> 로그인 세션 유지 및 액세스 토큰 자동 갱신</li>
              <li><span className="font-semibold">보존 기간:</span> 최대 14일 (로그아웃 또는 탈퇴 시 즉시 삭제)</li>
            </ul>
            <p className="mt-2">브라우저 설정에서 쿠키를 차단할 수 있으나, 이 경우 로그인 기능이 정상 동작하지 않을 수 있습니다.</p>

            <p className="font-bold text-gray-800 mt-6">8. 개인정보의 안전성 확보 조치</p>
            <ul className="list-disc pl-4 mt-2 space-y-1">
              <li>HTTPS(TLS) 암호화 통신</li>
              <li>JWT 기반 인증 토큰 및 HttpOnly 쿠키로 보관, 탈취 위험 최소화</li>
              <li>데이터베이스 접근 권한 최소화</li>
              <li>정기적 보안 점검</li>
            </ul>

            <p className="font-bold text-gray-800 mt-6">9. 만 14세 미만 사용자에 관한 사항</p>
            <p className="mt-1">서비스는 만 14세 미만 아동의 가입을 제한합니다. 만약 만 14세 미만 아동의 개인정보가 수집된 사실이 확인될 경우, 즉시 해당 정보를 삭제합니다.</p>

            <p className="font-bold text-gray-800 mt-6">10. 개인정보 보호 책임자 및 문의처</p>
            <div className="mt-2 border border-gray-200 rounded-lg overflow-hidden text-xs">
              <div className="flex bg-gray-50 font-semibold text-gray-700">
                <div className="w-20 px-3 py-2 border-r border-gray-200 shrink-0">항목</div>
                <div className="flex-1 px-3 py-2">내용</div>
              </div>
              {([
                ['책임자', '허원영'],
                ['이메일', 'phosom201@ouor.in'],
                ['처리 부서', 'Phosom 운영팀'],
              ] as const).map(([label, value], i) => (
                <div key={i} className="flex border-t border-gray-200">
                  <div className="w-20 px-3 py-2 border-r border-gray-200 shrink-0">{label}</div>
                  <div className="flex-1 px-3 py-2">{value}</div>
                </div>
              ))}
            </div>
            <p className="mt-2">개인정보 관련 문의·불만·피해구제는 위 연락처로 접수해주세요.</p>

            <p className="font-semibold text-gray-700 mt-4">권익침해 구제 기관</p>
            <p className="mt-1">기타 개인정보 침해에 대한 신고·상담이 필요하신 경우 아래 기관에 문의하실 수 있습니다.</p>
            <ul className="list-disc pl-4 mt-2 space-y-1">
              <li>개인정보보호위원회 (privacy.go.kr / 국번없이 182)</li>
              <li>개인정보침해신고센터 (privacy.kisa.or.kr / 국번없이 118)</li>
              <li>대검찰청 사이버범죄수사단 (spo.go.kr / 02-3480-3573)</li>
              <li>경찰청 사이버안전국 (cyberbureau.police.go.kr / 국번없이 182)</li>
            </ul>

            <p className="font-bold text-gray-800 mt-6">11. 개인정보처리방침 변경</p>
            <p className="mt-1">본 방침은 법령·정책 또는 보안기술의 변경에 따라 내용 수정이 있을 수 있으며, 변경 시 시행일 7일 전에 공지합니다.</p>
            <p className="mt-2 text-xs text-gray-400">공고일: 2026년 4월 29일 · 시행일: 2026년 4월 29일</p>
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
            onManageFrames={onManageFrames}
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
  onManageFrames,
  onLogout,
  onTerms,
  onPrivacy,
  onSupport,
  onDelete,
}: {
  onClose: () => void;
  onManageFrames?: () => void;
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
          <SettingItem title="내 제작소 관리" onClick={() => { onClose(); onManageFrames?.(); }} />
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
          <p className="text-sm text-gray-500 leading-relaxed">
            탈퇴 시 작성하신 프레임과 모든 활동 내역이 삭제되며, 복구할 수 없습니다.
          </p>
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
            disabled={isPending}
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
