import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FrameType } from "../types";
import { RefObject } from "react";

interface FinalResultOverlayProps {
  showResult: boolean;
  isFrameLandscape: boolean;
  selectedFrameType: FrameType | null;
  resultCanvasRef: RefObject<HTMLCanvasElement>;
  isSaved: boolean;
  onBack: () => void;
  resetCapture: () => void;
  setIsSaved: (saved: boolean) => void;
}

export function FinalResultOverlay({
  showResult,
  isFrameLandscape,
  selectedFrameType,
  resultCanvasRef,
  isSaved,
  onBack,
  resetCapture,
  setIsSaved,
}: FinalResultOverlayProps) {
  if (!showResult || !selectedFrameType) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center p-6"
      >
        <div className="flex-1 w-full overflow-y-auto flex flex-col items-center py-8">
          <h2 className="text-white text-2xl font-bold mb-6 font-jua tracking-wider">
            인생네컷 완성! ✨
          </h2>
          <div
            className={cn(
              "bg-white p-3 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] w-full transform rotate-1 transition-all",
              isFrameLandscape ? "max-w-[600px]" : "max-w-[300px]",
            )}
          >
            <canvas
              ref={resultCanvasRef}
              className="rounded-xl shadow-inner bg-gray-50"
              style={{
                width: "100%",
                height: "auto",
                aspectRatio: selectedFrameType.canvasSize
                  ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`
                  : selectedFrameType.ratio
                    ? `1 / ${selectedFrameType.ratio}`
                    : "1 / 1.4",
              }}
            />
          </div>
        </div>

        <div className="w-full grid grid-cols-2 gap-4 pb-8">
          <Button
            onClick={() => {
              if (isSaved) {
                onBack();
              } else {
                resetCapture();
              }
            }}
            variant="outline"
            className="bg-white/10 text-white border-white/20 rounded-2xl py-7 font-bold"
          >
            {isSaved ? "홈으로 가기" : "다시 찍기"}
          </Button>
          <Button
            onClick={() => {
              const link = document.createElement("a");
              const category = selectedFrameType?.category;
              const filename =
                category === "classic"
                  ? "phosom-4cut.png"
                  : category === "polaroid"
                    ? "phosom-polaroid.png"
                    : "phosom-default.png";
              link.download = filename;
              link.href =
                resultCanvasRef.current?.toDataURL("image/png") || "";
              link.click();

              setIsSaved(true);
            }}
            className="cotton-gradient text-raccoon-dark rounded-2xl py-7 font-bold shadow-lg"
          >
            저장하기
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
