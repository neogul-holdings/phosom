import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import { FRAME_CATEGORIES, MAX_FRAME_CATEGORY_SELECT, ADMIN_ONLY_CATEGORIES } from "@/lib/constants/categories";

interface FrameRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: () => void;
  frameName: string;
  setFrameName: (val: string) => void;
  frameDesc: string;
  setFrameDesc: (val: string) => void;
  categoryIds: number[];
  setCategoryIds: (val: number[]) => void;
  visibility: string;
  setVisibility: (val: string) => void;
  isRegistering?: boolean;
  /** 신규 등록 vs 기존 프레임 편집 — UI 문구만 구분 */
  mode?: "register" | "edit";
  /** 가져오기(remix) 시 편집 불가, 저장 시 설명 끝에 자동 포함 */
  fixedAttributionLine?: string | null;
}

export default function FrameRegistrationModal({
  isOpen,
  onClose,
  onRegister,
  frameName,
  setFrameName,
  frameDesc,
  setFrameDesc,
  categoryIds,
  setCategoryIds,
  visibility,
  setVisibility,
  isRegistering = false,
  mode = "register",
  fixedAttributionLine,
}: FrameRegistrationModalProps) {
  const title = mode === "edit" ? "프레임 수정" : "프레임 등록";
  const submitLabel = mode === "edit" ? "수정 완료하기" : "최종 등록하기";
  const pendingLabel = mode === "edit" ? "수정 중..." : "등록 중...";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="registration"
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 30, stiffness: 300 }}
          className="absolute inset-0 z-[100] flex flex-col bg-white text-raccoon-dark"
        >
          <header className="h-16 px-6 flex items-center gap-4 flex-shrink-0 bg-white/50 backdrop-blur-sm z-20">
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
            >
              <ChevronLeft size={24} />
            </button>
            <h2 className="text-xl font-black text-raccoon-dark">
              {title}
            </h2>
          </header>

          <div className="flex-1 overflow-y-auto p-6 space-y-8">
            <div className="space-y-3">
              <label className="text-sm font-bold text-gray-400 ml-1">
                프레임 이름
              </label>
              <Input
                placeholder="예: 벚꽃 흩날리는 오후"
                value={frameName}
                onChange={(e) => setFrameName(e.target.value)}
                className="bg-white border-gray-100 h-16 rounded-2xl text-raccoon-dark placeholder:text-gray-300 focus-visible:ring-cotton-pink shadow-sm"
              />
            </div>

            <div className="space-y-3">
              {fixedAttributionLine ? (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-gray-400 ml-1">가져오기 출처</p>
                    <p className="text-[11px] font-medium text-gray-400/90 ml-1 leading-snug -mt-1">
                      저장 시 아래 문구가 항상 설명 맨 끝에 포함돼요. (삭제·수정 불가)
                    </p>
                    <div
                      className="w-full rounded-2xl border border-cotton-pink/20 bg-cotton-pink/5 px-4 py-3 text-[13px] font-medium leading-relaxed text-raccoon-dark/90 whitespace-pre-wrap break-words"
                      aria-readonly="true"
                    >
                      {fixedAttributionLine}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-400 ml-1">
                      추가 설명 <span className="font-medium text-gray-300">(선택)</span>
                    </label>
                    <textarea
                      placeholder="이 프레임에 대해 더 적고 싶은 내용이 있으면 적어주세요."
                      value={frameDesc}
                      onChange={(e) => setFrameDesc(e.target.value)}
                      className="w-full bg-white border border-gray-100 rounded-2xl p-4 h-32 text-raccoon-dark placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-cotton-pink resize-none shadow-sm"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <label className="text-sm font-bold text-gray-400 ml-1">
                    상세 설명
                  </label>
                  <textarea
                    placeholder="프레임에 대한 설명을 적어주세요."
                    value={frameDesc}
                    onChange={(e) => setFrameDesc(e.target.value)}
                    className="w-full bg-white border border-gray-100 rounded-2xl p-4 h-40 text-raccoon-dark placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-cotton-pink resize-none shadow-sm"
                  />
                </>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between ml-1">
                <label className="text-sm font-bold text-gray-400">
                  카테고리
                </label>
                {MAX_FRAME_CATEGORY_SELECT > 1 && (
                  <span className="text-[10px] text-gray-300">최대 {MAX_FRAME_CATEGORY_SELECT}개</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {FRAME_CATEGORIES.filter(cat => !ADMIN_ONLY_CATEGORIES.includes(cat.id)).map((cat) => (
                  <Badge
                    key={cat.id}
                    className={cn(
                      "px-4 py-2 rounded-full border-none cursor-pointer transition-all shadow-sm",
                      categoryIds.includes(cat.id)
                        ? "bg-cotton-pink text-white"
                        : "bg-white text-gray-400 hover:bg-gray-50",
                    )}
                    onClick={() => {
                      if (categoryIds.includes(cat.id)) {
                        setCategoryIds(categoryIds.filter((id) => id !== cat.id));
                      } else {
                        if (categoryIds.length >= MAX_FRAME_CATEGORY_SELECT) {
                          if (MAX_FRAME_CATEGORY_SELECT === 1) {
                            setCategoryIds([cat.id]);
                          } else {
                            toast.error(`카테고리는 최대 ${MAX_FRAME_CATEGORY_SELECT}개까지 선택할 수 있어요.`);
                          }
                          return;
                        }
                        setCategoryIds([...categoryIds, cat.id]);
                      }
                    }}
                  >
                    {cat.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-sm font-bold text-gray-400 ml-1">
                공개 범위
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "public", label: "전체 공개" },
                  { id: "link", label: "링크 공개" },
                  { id: "private", label: "비공개" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setVisibility(opt.id)}
                    className={cn(
                      "py-4 rounded-2xl text-sm font-bold transition-all border-2 shadow-sm",
                      visibility === opt.id
                        ? "bg-cotton-pink/10 border-cotton-pink text-cotton-pink"
                        : "bg-white border-transparent text-gray-400 hover:border-gray-100",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>


          <div className="p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] bg-white border-t border-gray-100 flex-shrink-0 z-30">
            <button
              onClick={onRegister}
              disabled={isRegistering}
              className={cn(
                "w-full text-white rounded-2xl py-5 text-base font-bold shadow-lg transition-all flex items-center justify-center gap-3 active:scale-[0.98]",
                isRegistering ? "bg-gray-300 cursor-not-allowed" : "bg-cotton-pink"
              )}
            >
              {isRegistering ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {pendingLabel}
                </>
              ) : (
                submitLabel
              )}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
