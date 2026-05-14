import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";

interface EditorExitConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function EditorExitConfirmModal({
  isOpen,
  onCancel,
  onConfirm,
}: EditorExitConfirmModalProps) {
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
            onClick={onCancel}
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-exit-title"
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            className="relative w-full max-w-sm rounded-[2rem] bg-white p-8 shadow-2xl border border-gray-100"
          >
            <h2
              id="editor-exit-title"
              className="text-lg font-black text-gray-900 text-center mb-3"
            >
              편집을 종료할까요?
            </h2>
            <p className="text-sm text-gray-500 text-center leading-relaxed mb-8">
              저장하지 않은 내용은 모두 사라집니다.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                className="rounded-2xl py-6 font-bold border-gray-200"
              >
                계속 편집
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onConfirm}
                className="rounded-2xl py-6 font-bold border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
              >
                나가기
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
