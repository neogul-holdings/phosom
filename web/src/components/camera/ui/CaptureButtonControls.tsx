import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import React from "react";

/** w-20 버튼 + border-[8px] 링에 맞춘 카운트다운 원주 (r=40) */
const COUNTDOWN_RING_LEN = 2 * Math.PI * 40;

interface CaptureButtonControlsProps {
  isLandscapeUI: boolean;
  deviceOrientation: "portrait" | "landscape";
  onBack: () => void;
  handleCaptureClick: () => void;
  isDisabled: boolean;
  countdown: number | null;
  needsLandscape: boolean;
  timerDuration: number;
  zoomControls?: React.ReactNode;
  toggleCamera: () => void;
}

export function CaptureButtonControls({
  isLandscapeUI,
  deviceOrientation: _deviceOrientation,
  onBack: _onBack,
  handleCaptureClick,
  isDisabled,
  countdown,
  needsLandscape,
  timerDuration,
  zoomControls,
  toggleCamera,
}: CaptureButtonControlsProps) {
  const shutterRing = countdown !== null && (
    <div className="absolute inset-0 -m-[8px] flex items-center justify-center pointer-events-none">
      <svg width="96" height="96" viewBox="0 0 96 96" className="-rotate-90 shrink-0">
        <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(232, 96, 60, 0.1)" strokeWidth="8" />
        <motion.circle
          cx="48"
          cy="48"
          r="40"
          fill="none"
          stroke="#E8603C"
          strokeWidth="8"
          strokeDasharray={COUNTDOWN_RING_LEN}
          initial={{ strokeDashoffset: COUNTDOWN_RING_LEN }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: timerDuration, ease: "linear" }}
        />
      </svg>
    </div>
  );

  const captureButtonClass = cn(
    "w-20 h-20 bg-white rounded-full p-1.5 border-[8px] border-white/20 shadow-[0_0_28px_rgba(255,255,255,0.25)] relative group",
    isDisabled || (!isLandscapeUI && needsLandscape) ? "opacity-50 grayscale" : "transition-transform",
  );

  const captureInner = (
    <div className="w-full h-full bg-white rounded-full border-2 border-black/5 flex items-center justify-center overflow-hidden">
      {countdown !== null ? (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-2xl font-black text-cotton-pink">
          {countdown}
        </motion.div>
      ) : (
        <div className="w-9 h-9 rounded-full border-2 border-cotton-pink/30 transition-colors flex items-center justify-center">
          <div className="w-6 h-6 rounded-full bg-cotton-pink/10" />
        </div>
      )}
    </div>
  );

  // 세로 모드 UI (하단·작은 셔터, 긴 프레임 하단 가림 최소화)
  if (!isLandscapeUI) {
    return (
      <div className="absolute bottom-0 left-0 right-0 z-[70] flex flex-col items-center pointer-events-none px-6 pt-8 pb-[max(1.25rem,calc(0.75rem+env(safe-area-inset-bottom,0px)))] bg-gradient-to-t from-black/75 via-black/30 to-transparent">
        {zoomControls && (
          <div className="mb-3 pointer-events-auto">
            {zoomControls}
          </div>
        )}
        <div className="relative w-full max-w-[320px] flex items-center justify-center pointer-events-none">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={handleCaptureClick}
            disabled={isDisabled || needsLandscape}
            className={cn(captureButtonClass, "pointer-events-auto shrink-0")}
          >
            {captureInner}
            {shutterRing}
          </motion.button>

          <div className="absolute right-0 pointer-events-auto flex justify-end">
            <button
              onClick={toggleCamera}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full text-white border border-white/10 transition-all duration-300 active:scale-90 hover:bg-white/20 shadow-lg"
            >
              <RefreshCw size={24} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 가로 모드 UI (우측 고정) — 줌 컬럼(왼) + 촬영 버튼(오른, 세로 중앙)
  return (
    <div className="absolute right-0 top-0 bottom-0 w-32 pr-1 pl-1 bg-gradient-to-l from-black/75 via-black/25 to-transparent flex flex-row items-center justify-end gap-3 z-[70] pointer-events-none">
      {/* 줌 버튼 컬럼 — 세로로 쌓임, 가운데 정렬 */}
      {zoomControls && (
        <div className="flex flex-col items-center justify-center gap-2 pointer-events-auto">
          {zoomControls}
        </div>
      )}
      
      {/* 촬영 버튼 & 전환 버튼 컬럼 */}
      <div className="flex flex-col items-center justify-center gap-6 pointer-events-auto h-full">
        <div className="flex-1" />
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={handleCaptureClick}
          disabled={isDisabled}
          className={cn(captureButtonClass, "shrink-0")}
        >
          {captureInner}
          {shutterRing}
        </motion.button>
        <div className="flex-1 flex flex-col justify-start w-full items-center pt-2">
          <button
            onClick={toggleCamera}
            className="p-3 bg-black/40 backdrop-blur-md rounded-full text-white border border-white/10 transition-all duration-300 active:scale-90 hover:bg-white/20 shadow-lg"
          >
            <RefreshCw size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}
