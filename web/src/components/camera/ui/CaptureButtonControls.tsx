import { ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CaptureButtonControlsProps {
  isLandscapeUI: boolean;
  deviceOrientation: "portrait" | "landscape";
  onBack: () => void;
  handleCaptureClick: () => void;
  isDisabled: boolean;
  countdown: number | null;
  needsLandscape: boolean;
  timerDuration: number;
}

export function CaptureButtonControls({
  isLandscapeUI,
  deviceOrientation,
  onBack,
  handleCaptureClick,
  isDisabled,
  countdown,
  needsLandscape,
  timerDuration,
}: CaptureButtonControlsProps) {
  // 세로 모드 UI (하단 고정)
  if (!isLandscapeUI) {
    return (
      <div className="absolute bottom-0 left-0 right-0 h-44 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center px-8 pb-10 z-[70]">
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={handleCaptureClick}
          disabled={isDisabled || needsLandscape}
          className={cn(
            "w-28 h-28 bg-white rounded-full p-2 border-[12px] border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.3)] relative group",
            isDisabled || needsLandscape ? "opacity-50 grayscale" : "transition-transform",
          )}
        >
          <div className="w-full h-full bg-white rounded-full border-4 border-black/5 flex items-center justify-center overflow-hidden">
            {countdown !== null ? (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="text-3xl font-black text-cotton-pink"
              >
                {countdown}
              </motion.div>
            ) : (
              <div className="w-14 h-14 rounded-full border-2 border-cotton-pink/30 transition-colors flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-cotton-pink/10" />
              </div>
            )}
          </div>
          {/* Shutter Ring Animation */}
          {countdown !== null && (
            <div className="absolute inset-x-0 inset-y-0 -m-[12px] pointer-events-none">
              <svg className="w-[112px] h-[112px] -rotate-90">
                <circle cx="56" cy="56" r="50" fill="none" stroke="rgba(232, 96, 60, 0.1)" strokeWidth="12" />
                <motion.circle
                  cx="56"
                  cy="56"
                  r="50"
                  fill="none"
                  stroke="#E8603C"
                  strokeWidth="12"
                  strokeDasharray="314.16"
                  initial={{ strokeDashoffset: 314.16 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: timerDuration, ease: "linear" }}
                />
              </svg>
            </div>
          )}
        </motion.button>
      </div>
    );
  }

  // 가로 모드 UI (우측 고정) - 이미지 4번 케이스
  if (isLandscapeUI) {
    return (
      <div className="absolute right-0 top-0 bottom-0 w-28 bg-gradient-to-l from-black/80 to-transparent flex flex-col items-center justify-center gap-6 z-[70]">
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={handleCaptureClick}
          disabled={isDisabled}
          className={cn(
            "w-28 h-28 bg-white rounded-full p-2 border-[12px] border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.3)] relative group",
            isDisabled ? "opacity-50 grayscale" : "",
          )}
        >
          <div className="w-full h-full bg-white rounded-full border-4 border-black/5 flex items-center justify-center overflow-hidden">
            {countdown !== null ? (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="text-3xl font-black text-cotton-pink"
              >
                {countdown}
              </motion.div>
            ) : (
              <div className="w-14 h-14 rounded-full border-2 border-cotton-pink/30 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-cotton-pink/10" />
              </div>
            )}
          </div>
          {/* Shutter Ring Animation */}
          {countdown !== null && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none -m-[12px]">
              <svg className="w-[112px] h-[112px] -rotate-90">
                <circle cx="56" cy="56" r="50" fill="none" stroke="rgba(232, 96, 60, 0.1)" strokeWidth="12" />
                <motion.circle
                  cx="56"
                  cy="56"
                  r="50"
                  fill="none"
                  stroke="#E8603C"
                  strokeWidth="12"
                  strokeDasharray="314.16"
                  initial={{ strokeDashoffset: 314.16 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: timerDuration, ease: "linear" }}
                />
              </svg>
            </div>
          )}
        </motion.button>
      </div>
    );
  }

  // 세로 모드 UI (하단 고정) - 이미지 3번 케이스
  return (
    <div className="absolute bottom-0 left-0 right-0 h-44 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center px-8 pb-10 z-[70]">
      <motion.button
        whileTap={{ scale: 0.8 }}
        onClick={handleCaptureClick}
        disabled={isDisabled || needsLandscape}
        className={cn(
          "w-28 h-28 bg-white rounded-full p-2 border-[12px] border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.3)] relative group",
          isDisabled || needsLandscape ? "opacity-50 grayscale" : "transition-transform",
        )}
      >
        <div className="w-full h-full bg-white rounded-full border-4 border-black/5 flex items-center justify-center overflow-hidden">
          {countdown !== null ? (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="text-3xl font-black text-cotton-pink"
            >
              {countdown}
            </motion.div>
          ) : (
            <div className="w-14 h-14 rounded-full border-2 border-cotton-pink/30 flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-cotton-pink/10" />
            </div>
          )}
        </div>
        {/* Shutter Ring Animation */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none -m-[12px]">
            <svg className="w-[112px] h-[112px] -rotate-90">
              <circle cx="56" cy="56" r="50" fill="none" stroke="rgba(232, 96, 60, 0.1)" strokeWidth="12" />
              <motion.circle
                cx="56"
                cy="56"
                r="50"
                fill="none"
                stroke="#E8603C"
                strokeWidth="12"
                strokeDasharray="314.16"
                initial={{ strokeDashoffset: 314.16 }}
                animate={{ strokeDashoffset: 0 }}
                transition={{ duration: timerDuration, ease: "linear" }}
              />
            </svg>
          </div>
        )}
      </motion.button>
    </div>
  );
}
