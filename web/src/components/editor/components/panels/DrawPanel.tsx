import React from "react";
import { cn } from "@/lib/utils";
import { FRAME_COLORS } from "../../constants/frameColors";
import { Palette } from "lucide-react";

interface DrawPanelProps {
  brushWidth: number;
  setBrushWidth: (width: number) => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
  onOpenPicker: () => void;
}

export default function DrawPanel({
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
  onOpenPicker,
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
            <button
              onClick={onOpenPicker}
              className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors active:scale-95"
              title="커스텀 색상 선택"
            >
              <Palette size={14} className="text-gray-600" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {FRAME_COLORS.map((item) => (
              <button
                key={item.color}
                type="button"
                onClick={() => setBrushColor(item.color)}
                className={cn(
                  "h-6 w-6 rounded-full border transition-all active:scale-90",
                  brushColor === item.color ? "scale-110 border-gray-900 shadow-md" : "border-transparent shadow-sm"
                )}
                style={{ backgroundColor: item.color }}
                title={item.name}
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
