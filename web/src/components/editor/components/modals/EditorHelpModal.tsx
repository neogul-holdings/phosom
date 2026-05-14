import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Keyboard } from "lucide-react";

interface EditorHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  keys: string[];
  description: string;
}

const SHORTCUTS: ShortcutRow[] = [
  { keys: ["V"], description: "선택 도구" },
  { keys: ["T"], description: "텍스트 도구" },
  { keys: ["P"], description: "그리기 도구" },
  { keys: ["S"], description: "스티커" },
  { keys: ["B"], description: "배경" },
];

function KeyCap({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-md bg-white border border-gray-200 shadow-sm text-[11px] font-bold text-gray-700">
      {children}
    </kbd>
  );
}

export default function EditorHelpModal({
  isOpen,
  onClose,
}: EditorHelpModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="absolute inset-0 z-[1000] flex items-center justify-center p-6">
          <motion.button
            type="button"
            aria-label="닫기"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-help-title"
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            className="relative w-full max-w-md max-h-[85vh] overflow-hidden rounded-[2rem] bg-white shadow-2xl border border-gray-100 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-7 pt-6 pb-3 shrink-0">
              <h2
                id="editor-help-title"
                className="text-lg font-black text-gray-900"
              >
                에디터 사용법
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="닫기 (다시 보지 않기)"
                className="p-2 -mr-2 rounded-full hover:bg-gray-50 transition-colors text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="px-7 pb-5 overflow-y-auto scrollbar-hide">
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Keyboard size={16} className="text-[#E55737]" />
                  <h3 className="text-[13px] font-black text-gray-800 tracking-wide uppercase">
                    단축키
                  </h3>
                </div>
                <ul className="space-y-2">
                  {SHORTCUTS.map(({ keys, description }) => (
                    <li
                      key={description}
                      className="flex items-center justify-between gap-3 py-1"
                    >
                      <span className="text-[13px] text-gray-600 font-medium">
                        {description}
                      </span>
                      <span className="flex items-center gap-1 flex-shrink-0">
                        {keys.map((k, i) => (
                          <React.Fragment key={`${k}-${i}`}>
                            {i > 0 && (
                              <span className="text-[10px] text-gray-300 font-bold">
                                +
                              </span>
                            )}
                            <KeyCap>{k}</KeyCap>
                          </React.Fragment>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Footer note */}
            <div className="px-7 py-4 border-t border-gray-100 bg-gray-50/50 shrink-0">
              <p className="text-[11px] text-gray-400 text-center">
                닫기 버튼을 누르면 다시 자동으로 열리지 않아요. 상단 ? 버튼으로 언제든 다시 볼 수 있어요.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
