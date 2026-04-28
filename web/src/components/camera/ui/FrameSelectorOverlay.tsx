import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { FrameType, FrameData } from "../types";
import { FRAME_TYPES } from "../constants";

interface FrameSelectorOverlayProps {
  isSelectingFrame: boolean;
  setIsSelectingFrame: (val: boolean) => void;
  selectorStep: "main" | "polaroid" | "none";
  setSelectorStep: (step: "main" | "polaroid" | "none") => void;
  frameData: FrameData | null;
  setSelectedFrameType: (type: FrameType) => void;
  setFrameOverlay: (overlay: string | null) => void;
}

export function FrameSelectorOverlay({
  isSelectingFrame,
  setIsSelectingFrame,
  selectorStep,
  setSelectorStep,
  frameData,
  setSelectedFrameType,
  setFrameOverlay,
}: FrameSelectorOverlayProps) {
  return (
    <AnimatePresence>
      {isSelectingFrame && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/20 backdrop-blur-md z-[100] flex items-center justify-center p-6"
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
                {selectorStep === "polaroid" && "폴라로이드 스타일"}
                {selectorStep === "none" && "비율 선택"}
              </h3>
              <p className="text-sm text-gray-400 font-medium">
                {selectorStep === "main" && "어떤 스타일로 촬영할까요?"}
                {selectorStep === "polaroid" && "원하는 사이즈를 골라보세요."}
                {selectorStep === "none" && "원하는 비율을 선택하세요."}
              </p>
            </div>

            <div className="space-y-4">
              {selectorStep === "main" && (
                <div className="grid gap-3">
                  {frameData && (
                    <button
                      onClick={() => {
                        setSelectedFrameType(frameData.type);
                        setIsSelectingFrame(false);
                      }}
                      className="flex items-center gap-6 p-5 rounded-3xl bg-cotton-pink/10 border-2 border-cotton-pink/30 text-left group transition-all"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-3xl transition-transform">
                        ✨
                      </div>
                      <div>
                        <h4 className="font-black text-gray-900 text-lg leading-tight">
                          내가 만든 프레임
                        </h4>
                        <p className="text-[10px] text-cotton-pink font-bold uppercase tracking-wider mt-1">
                          Direct from Editor
                        </p>
                      </div>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setSelectedFrameType(
                        FRAME_TYPES.find((f) => f.id === "classic-4")!,
                      );
                      setFrameOverlay(null);
                      setIsSelectingFrame(false);
                    }}
                    className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                      🎞️
                    </div>
                    <div>
                      <h4 className="font-black text-gray-900 text-lg">
                        네컷
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Classic 4-Cut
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
                        Aspect Ratios
                      </p>
                    </div>
                  </button>
                </div>
              )}

              {selectorStep === "polaroid" && (
                <div className="grid gap-3">
                  <button
                    onClick={() => {
                      setSelectedFrameType(
                        FRAME_TYPES.find(
                          (f) => f.id === "polaroid-standard",
                        )!,
                      );
                      setFrameOverlay(null);
                      setIsSelectingFrame(false);
                    }}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      📱
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-base">
                        직사각형 폴라로이드
                      </h4>
                      <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                        5.4 X 8.6cm
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedFrameType(
                        FRAME_TYPES.find((f) => f.id === "polaroid-square")!,
                      );
                      setFrameOverlay(null);
                      setIsSelectingFrame(false);
                    }}
                    className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                      ⏹️
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-base">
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
                  {FRAME_TYPES.filter((f) => f.category === "none").map(
                    (type) => (
                      <button
                        key={type.id}
                        onClick={() => {
                          setSelectedFrameType(type);
                          setFrameOverlay(null);
                          setIsSelectingFrame(false);
                        }}
                        className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all active:scale-95 text-center group"
                      >
                        <div className="text-3xl group-hover:scale-110 transition-transform">
                          {type.icon}
                        </div>
                        <span className="font-black text-gray-900 text-sm whitespace-nowrap">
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
                  onClick={() => setIsSelectingFrame(false)}
                  className="w-full text-gray-400 font-bold rounded-full"
                >
                  닫기
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
