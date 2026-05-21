import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { FRAME_TYPES } from "../../constants";
import type { FrameType } from "../../constants";

interface FrameTypeSelectorProps {
  isOpen: boolean;
  onSelect: (frameType: FrameType) => void;
  onBack: () => void;
}

export default function FrameTypeSelector({
  isOpen,
  onSelect,
  onBack,
}: FrameTypeSelectorProps) {
  const [selectorStep, setSelectorStep] = useState<
    "main" | "multishot" | "polaroid" | "none"
  >("main");

  const handleSelect = (frameTypeId: string) => {
    const found = FRAME_TYPES.find((f) => f.id === frameTypeId);
    if (found) onSelect(found);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            className="bg-white rounded-[2rem] p-8 w-full max-w-sm shadow-2xl space-y-6 flex flex-col"
          >
            <div className="text-center space-y-2 flex-shrink-0">
              <h3 className="text-2xl font-black text-[#1A1A1A]">
                {selectorStep === "main" && "스타일 선택"}
                {selectorStep === "multishot" && "네컷 스타일"}
                {selectorStep === "polaroid" && "폴라로이드 스타일"}
                {selectorStep === "none" && "비율 선택"}
              </h3>
              <p className="text-sm text-gray-400 font-medium">
                {selectorStep === "main" && "어떤 스타일로 제작할까요?"}
                {selectorStep === "multishot" && "원하는 레이아웃을 골라보세요."}
                {selectorStep === "polaroid" && "원하는 사이즈를 골라보세요."}
                {selectorStep === "none" && "원하는 비율을 선택하세요."}
              </p>
            </div>

            <div className="space-y-4">
              {selectorStep === "main" && (
                <div className="grid gap-3">
                  <button
                    onClick={() => setSelectorStep("multishot")}
                    className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                      🎞️
                    </div>
                    <div>
                      <h4 className="font-black text-gray-900 text-lg">네컷</h4>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Multi-shot Layout
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectorStep("polaroid")}
                    className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                      📸
                    </div>
                    <div>
                      <h4 className="font-black text-gray-900 text-lg">
                        폴라로이드
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Polaroid Style
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectorStep("none")}
                    className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                      ⏹️
                    </div>
                    <div>
                      <h4 className="font-black text-gray-900 text-lg">
                        프레임 없음
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Custom Ratio
                      </p>
                    </div>
                  </button>
                </div>
              )}

              {selectorStep === "multishot" && (
                <div className="grid gap-3">
                  <button
                    onClick={() => handleSelect("square-4")}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      ⏹️
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">정방형 (2x2)</h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        4 Shots Grid
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => handleSelect("classic-1-4")}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      🎞️
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">가로 (1x4)</h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        4 Shots Strip
                      </p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleSelect("classic-4-1")}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      🎞️
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">세로 (4x1)</h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        4 Shots Vertical Strip
                      </p>
                    </div>
                  </button>
                </div>
              )}

              {selectorStep === "polaroid" && (
                <div className="grid gap-3">
                  <button
                    onClick={() => handleSelect("polaroid-standard")}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      📱
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">
                        직사각형 폴라로이드
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        5.4 X 8.6cm
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => handleSelect("polaroid-square")}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      ⏹️
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">
                        정사각형 폴라로이드
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        7.6 x 7.6 cm
                      </p>
                    </div>
                  </button>
                </div>
              )}

              {selectorStep === "none" && (
                <div className="grid grid-cols-2 gap-3">
                  {FRAME_TYPES.filter((type) => type.category === "none").map(
                    (type) => (
                      <button
                        key={type.id}
                        onClick={() => onSelect(type)}
                        className="flex flex-col items-center gap-3 p-5 rounded-[2rem] bg-gray-50 hover:bg-gray-100 transition-all active:scale-95 text-center group border-2 border-transparent hover:border-gray-200"
                      >
                        <div className="w-full h-16 flex items-center justify-center bg-white/50 rounded-2xl mb-1 group-hover:bg-white transition-colors">
                          <div
                            className="border-2 border-gray-900 rounded-sm transition-transform group-hover:scale-110 bg-transparent"
                            style={{
                              width: type.ratio === 1 ? "28px" : (type.ratio > 1 ? `${40 / type.ratio}px` : "40px"),
                              height: type.ratio === 1 ? "28px" : (type.ratio <= 1 ? `${40 * type.ratio}px` : "40px"),
                            }}
                          />
                        </div>
                        <span className="font-black text-gray-900 text-xs whitespace-nowrap">
                          {type.name}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>

            <div className="pt-2">
              {selectorStep !== "main" ? (
                <Button
                  variant="ghost"
                  onClick={() => setSelectorStep("main")}
                  className="w-full text-gray-400 font-bold rounded-full"
                >
                  이전으로
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  onClick={onBack}
                  className="w-full text-gray-400 font-bold rounded-full"
                >
                  뒤로가기
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
