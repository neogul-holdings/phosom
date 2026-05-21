"use client";

import { ZoomLevel } from "../hooks/useZoom";
import { cn } from "@/lib/utils";

interface ZoomControlsProps {
  zoomLevel: number;
  zoomLevels: ZoomLevel[];
  onZoomChange: (value: number) => void;
  vertical?: boolean;
}

export function ZoomControls({ zoomLevel, zoomLevels, onZoomChange, vertical = false }: ZoomControlsProps) {
  if (zoomLevels.length <= 1) return null;

  // 현재 줌값에 가장 가까운 레벨을 활성으로 표시
  const activeLevel = zoomLevels.reduce((prev, curr) =>
    Math.abs(curr.value - zoomLevel) < Math.abs(prev.value - zoomLevel) ? curr : prev
  );

  const buttonClass = (isActive: boolean) => cn(
    "min-w-[2.4rem] h-9 px-2 rounded-full text-xs font-bold transition-all duration-200 active:scale-90",
    isActive
      ? "bg-white/90 text-black shadow-lg scale-110"
      : "bg-black/40 text-white/80 backdrop-blur-sm hover:bg-black/60"
  );

  if (vertical) {
    return (
      <div className="flex flex-col items-center gap-2">
        {[...zoomLevels].reverse().map((level) => (
          <button key={level.value} onClick={() => onZoomChange(level.value)} className={buttonClass(activeLevel.value === level.value)}>
            {level.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {zoomLevels.map((level) => {
        const isActive = activeLevel.value === level.value;
        return (
          <button
            key={level.value}
            onClick={() => onZoomChange(level.value)}
            className={buttonClass(isActive)}
          >
            {level.label}
          </button>
        );
      })}
    </div>
  );
}
