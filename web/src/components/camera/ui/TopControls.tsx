import { ChevronLeft, RefreshCw, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

interface TopControlsProps {
  onBack: () => void;
  isNukkiMode: boolean;
  setIsNukkiMode: (val: boolean) => void;
  toggleCamera: () => void;
}

export function TopControls({
  onBack,
  isNukkiMode,
  setIsNukkiMode,
  toggleCamera,
}: TopControlsProps) {
  return (
    <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-50 pointer-events-none">
      <div className="flex gap-2 pointer-events-auto items-center">
        <button
          onClick={onBack}
          className="p-3 bg-black/20 backdrop-blur-md rounded-2xl text-white border border-white/10 transition-all active:scale-90 shadow-lg"
        >
          <ChevronLeft size={24} />
        </button>

        <button
          onClick={() => setIsNukkiMode(!isNukkiMode)}
          className={cn(
            "p-3 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 border shadow-lg",
            isNukkiMode
              ? "bg-cotton-pink text-white border-cotton-pink shadow-[0_0_15px_rgba(232,96,60,0.5)]"
              : "bg-black/20 backdrop-blur-md text-white border-white/10",
          )}
        >
          <UserPlus size={20} />
          <span className="text-sm font-bold truncate">라이브 누끼</span>
        </button>
      </div>

      <button
        onClick={toggleCamera}
        className="p-3 bg-black/20 backdrop-blur-md rounded-2xl text-white border border-white/10 transition-all pointer-events-auto active:scale-90 shadow-lg"
      >
        <RefreshCw size={24} />
      </button>
    </div>
  );
}
