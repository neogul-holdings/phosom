import React from "react";
import { cn } from "@/lib/utils";
import { Palette } from "lucide-react";

interface DrawPanelProps {
  brushWidth: number;
  setBrushWidth: (width: number) => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
}

const BRUSH_COLORS = [
  "#000000", "#FFFFFF", "#FF5A5A", "#FFB13C", "#FFE62D",
  "#81E768", "#68D2E7", "#6B88FF", "#B67AFF", "#FF7AF5",
];

export default function DrawPanel({
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
}: DrawPanelProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-gray-100 bg-gray-50 p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-black text-gray-500">브러쉬 두께</span>
            <span className="text-[10px] font-black tabular-nums text-gray-800">{brushWidth}px</span>
          </div>
          <input
            type="range"
            min="1"
            max="100"
            value={brushWidth}
            onChange={(e) => setBrushWidth(parseInt(e.target.value, 10))}
            className="h-1.5 w-full cursor-pointer rounded-lg bg-gray-200 accent-gray-900 appearance-none"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-gray-500">색상 선택</span>
              <div
                className="h-3 w-3 rounded-full border border-gray-200 shadow-sm"
                style={{ backgroundColor: brushColor }}
              />
            </div>
            <label className="cursor-pointer rounded-lg border border-gray-200 bg-white p-1.5 shadow-sm transition-colors hover:bg-gray-50 active:scale-95">
              <Palette size={14} className="text-gray-600" />
              <input
                type="color"
                className="sr-only"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {BRUSH_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setBrushColor(color)}
                className={cn(
                  "h-6 w-6 rounded-full border transition-all active:scale-90",
                  brushColor === color ? "scale-110 border-gray-900 shadow-md" : "border-transparent shadow-sm"
                )}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-amber-100/50 bg-amber-50/50 px-1 py-2">
        <p className="text-[10px] font-medium leading-relaxed text-amber-700">
          <span className="font-bold">💡</span> 위 막대를 내려 패널만 접어도 그리기는 그대로 이어져요. 가려진 부분까지 그리고 싶을 때 쓰면 돼요.
        </p>
      </div>
    </div>
  );
}
