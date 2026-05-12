import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Link as LinkIcon } from "lucide-react";
import { toast } from "sonner";
import type { SavedFrameData } from "../../hooks/useEditorSave";

interface SaveSuccessModalProps {
  isOpen: boolean;
  savedFrameInfo: SavedFrameData | null;
  onShoot: (data: SavedFrameData) => void;
  onGoToExplore: () => void;
}

export default function SaveSuccessModal({
  isOpen,
  savedFrameInfo,
  onShoot,
  onGoToExplore,
}: SaveSuccessModalProps) {
  // [기능 추가] 완성된 프레임의 링크를 클립보드에 복사하는 함수
  const handleCopyLink = () => {
    if (!savedFrameInfo?.shareId) return;
    
    // 공유용 URL 생성 (현재 도메인 + shareId 파라미터)
    const shareUrl = `${window.location.origin}/?use_frame_id=${savedFrameInfo.shareId}`;
    
    // 클립보드 복사 시도
    navigator.clipboard.writeText(shareUrl).then(() => {
      toast.success("링크가 복사되었습니다! 친구들에게 공유해보세요.");
    }).catch(() => {
      toast.error("링크 복사에 실패했습니다.");
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="absolute inset-0 z-[120] flex flex-col bg-white"
        >
          <header className="h-16 px-6 flex items-center border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-20">
            <h2 className="text-lg font-bold text-raccoon-dark">등록 완료</h2>
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center">
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm animate-in fade-in zoom-in duration-500 pb-10">
              <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-8 shadow-inner">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", damping: 12, stiffness: 200, delay: 0.2 }}
                >
                  <svg className="w-12 h-12 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <motion.path
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: 0.5 }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={3}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </motion.div>
              </div>

              <h3 className="text-2xl font-black text-raccoon-dark mb-2">프레임 등록 완료!</h3>
              <p className="text-gray-500 text-center mb-10 leading-relaxed px-4">
                나만의 멋진 프레임이 완성되었습니다!<br />
                이제 이 프레임으로 사진을 찍으러 가볼까요?
              </p>

              <div className="w-full aspect-[2/3] max-w-[200px] rounded-[2rem] bg-gray-50 p-4 mb-12 shadow-sm border border-gray-100 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(#E8603C 1px, transparent 1px)", backgroundSize: "16px 16px" }} />
                {savedFrameInfo?.url && (
                  <img src={savedFrameInfo.url} alt="registered frame" className="w-full h-full object-contain relative z-10 drop-shadow-xl" />
                )}
              </div>

              <div className="w-full space-y-3">
                {/* [1] 바로 촬영하기 버튼 */}
                <Button
                  onClick={() => {
                    if (savedFrameInfo) {
                      onShoot(savedFrameInfo);
                    }
                  }}
                  className="w-full rounded-2xl py-8 font-black text-lg cotton-gradient text-white shadow-[0_10px_30px_rgba(232,96,60,0.3)] active:scale-95 transition-transform"
                >
                  바로 촬영하기
                </Button>

                {/* [2] 공유하기 버튼: 비공개(PRIVATE)가 아닐 때만 노출합니다. */}
                {savedFrameInfo?.isPublic !== "PRIVATE" && (
                  <Button
                    variant="outline"
                    onClick={handleCopyLink}
                    className="w-full rounded-2xl py-8 font-black text-lg border-gray-200 text-gray-700 active:scale-95 transition-transform flex items-center justify-center gap-2"
                  >
                    <LinkIcon size={20} className="text-[#E8603C]" />
                    프레임 링크 공유하기
                  </Button>
                )}

                {/* [3] 탐색으로 돌아가기 버튼 */}
                <Button
                  variant="ghost"
                  onClick={onGoToExplore}
                  className="w-full rounded-2xl py-8 font-bold text-gray-400 hover:bg-gray-50 transition-colors"
                >
                  탐색으로 돌아가기
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
