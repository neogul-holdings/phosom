import React from "react";
import { Palette } from "lucide-react";
import { FRAME_COLORS } from "../../constants/frameColors";
import { cn } from "@/lib/utils";

interface BackgroundPanelProps {
  frameColor: string;
  setFrameColor: (color: string) => void;
  onOpenPicker: () => void;
}

export default function BackgroundPanel({
  frameColor,
  setFrameColor,
  onOpenPicker,
}: BackgroundPanelProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-gray-500">배경 색상</span>
            <div
              className="w-3 h-3 rounded-full border border-gray-200 shadow-sm"
              style={{ backgroundColor: frameColor }}
            />
          </div>
          <div className="flex items-center justify-end">
            {/* 커스텀 컬러 피커 버튼 */}
            <button
              onClick={onOpenPicker}
              className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors active:scale-95"
              title="커스텀 색상 선택"
            >
              <Palette size={14} className="text-gray-600" />
            </button>
          </div>
        </div>

        {/* 컬러 팔레트 그리드 */}
        <div className="flex flex-wrap gap-2">
          {FRAME_COLORS.map((item) => (
            <button
              key={item.color}
              onClick={() => setFrameColor(item.color)}
              className={cn(
                "w-6 h-6 rounded-full border transition-all active:scale-90",
                frameColor === item.color
                  ? "border-gray-900 scale-110 shadow-md"
                  : "border-transparent shadow-sm"
              )}
              style={{ backgroundColor: item.color }}
              title={item.name}
            />
          ))}
        </div>
      </div>

      <div className="px-1 py-2 bg-amber-50/50 rounded-xl border border-amber-100/50">
        <p className="text-[10px] leading-relaxed text-amber-700 font-medium">
          <span className="font-bold">💡</span> 배경 이미지는 <span className="font-bold underline">스티커</span> 메뉴에서 이미지를 업로드한 뒤, 레이어 순서를 맨 뒤로 보내 설정할 수 있습니다.
        </p>
      </div>
    </div>
  );
}
