import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, UserPlus, RefreshCw, Timer as TimerIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface TopControlsProps {
  onBack: () => void;
  isNukkiMode: boolean;
  setIsNukkiMode: (val: boolean) => void;
  toggleCamera: () => void;
  deviceOrientation: "portrait" | "landscape";
  isLandscapeUI: boolean;
  timer: number;
  setTimer: (val: number) => void;
}

export function TopControls({
  onBack,
  isNukkiMode,
  setIsNukkiMode,
  toggleCamera,
  deviceOrientation,
  isLandscapeUI,
  timer,
  setTimer,
}: TopControlsProps) {
  const [isTimerMenuOpen, setIsTimerMenuOpen] = useState(false);
  const rotateClass = "rotate-0"; 

  const timerOptions = [0, 2, 5, 10];

  return (
    <div 
      className={cn(
        "absolute z-50 pointer-events-none transition-all duration-500",
        isLandscapeUI
          ? "left-0 top-0 bottom-0 w-20 flex flex-col items-center justify-start py-8 gap-8" // 이미지 4: 가로 모드 (왼쪽 벽)
          : "top-0 left-0 right-0 p-6 flex justify-between items-start"                   // 이미지 3: 세로 모드 (상단 바)
      )}
    >
      <div className={cn("flex gap-4 pointer-events-auto items-center", isLandscapeUI ? "flex-col" : "flex-row")}>
        {/* 뒤로가기 버튼 */}
        <button
          onClick={onBack}
          className="p-3 bg-black/40 backdrop-blur-md rounded-full text-white border border-white/10 transition-all duration-300 active:scale-90 hover:bg-white/20 shadow-lg"
        >
          <ChevronLeft size={24} />
        </button>

        {/* 타이머 섹션 */}
        <div className="relative pointer-events-auto">
          <button
            onClick={() => setIsTimerMenuOpen(!isTimerMenuOpen)}
            className={cn(
              "p-3 rounded-full transition-all duration-300 active:scale-90 border shadow-lg relative flex items-center justify-center",
              timer > 0 || isTimerMenuOpen
                ? "bg-cotton-pink text-white border-cotton-pink shadow-[0_0_15px_rgba(232,96,60,0.5)]" 
                : "bg-black/40 backdrop-blur-md text-white border-white/10"
            )}
          >
            <TimerIcon size={24} />
            {timer > 0 && !isTimerMenuOpen && (
              <span className="absolute -bottom-1 -right-1 bg-black text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold border border-white/20">
                {timer}
              </span>
            )}
          </button>

          {/* 타이머 선택 메뉴 (팝오버 스타일) */}
          <AnimatePresence>
            {isTimerMenuOpen && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.8, y: isLandscapeUI ? 0 : 20, x: isLandscapeUI ? 20 : 0 }}
                animate={{ opacity: 1, scale: 1, y: isLandscapeUI ? 0 : 12, x: isLandscapeUI ? 12 : 0 }}
                exit={{ opacity: 0, scale: 0.8, y: isLandscapeUI ? 0 : 20, x: isLandscapeUI ? 20 : 0 }}
                className={cn(
                  "absolute z-[100] bg-black/80 backdrop-blur-xl border border-white/20 rounded-[2rem] p-1.5 flex shadow-2xl items-center",
                  isLandscapeUI ? "left-full top-0 flex-col ml-2" : "top-full left-0 flex-row mt-2"
                )}
              >
                {timerOptions.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => {
                      setTimer(opt);
                      setIsTimerMenuOpen(false);
                    }}
                    className={cn(
                      "w-11 h-11 rounded-full flex items-center justify-center text-sm font-black transition-all duration-300",
                      timer === opt 
                        ? "bg-white text-raccoon-dark scale-110 shadow-lg" 
                        : "text-white/60 hover:text-white hover:bg-white/10"
                    )}
                  >
                    {opt === 0 ? "Off" : opt}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 라이브 누끼 버튼 */}
        <button
          onClick={() => setIsNukkiMode(!isNukkiMode)}
          className={cn(
            "h-12 rounded-full flex items-center justify-center gap-2 transition-all duration-300 active:scale-95 border shadow-lg",
            isNukkiMode
              ? "bg-cotton-pink text-white border-cotton-pink shadow-[0_0_15px_rgba(232,96,60,0.5)]"
              : "bg-black/40 backdrop-blur-md text-white border-white/10",
            isLandscapeUI ? "w-12 px-0 flex-col h-16" : "px-4"
          )}
        >
          <UserPlus size={20} />
          {!isLandscapeUI && <span className="text-sm font-bold whitespace-nowrap">라이브 누끼</span>}
          {isLandscapeUI && <span className="text-[10px] font-bold">누끼</span>}
        </button>
      </div>

      {/* 카메라 전환 버튼 */}
      <div className={cn("pointer-events-auto", isLandscapeUI ? "mt-auto" : "ml-auto")}>
        <button
          onClick={toggleCamera}
          className="p-3 bg-black/40 backdrop-blur-md rounded-full text-white border border-white/10 transition-all duration-300 active:scale-90 hover:bg-white/20 shadow-lg"
        >
          <RefreshCw size={24} />
        </button>
      </div>
    </div>
  );
}
