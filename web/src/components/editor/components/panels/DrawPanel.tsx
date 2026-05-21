import React from "react";
import { cn } from "@/lib/utils";
import { FRAME_COLORS } from "../../constants/frameColors";
import { Palette, Square, Circle, Triangle, Pencil } from "lucide-react";
import type { ShapeType, ShapeMode } from "../../hooks/useCanvasObjects";

interface DrawPanelProps {
  brushWidth: number;
  setBrushWidth: (width: number) => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
  onOpenPicker: () => void;
  isDrawing: boolean;
  onTogglePen: () => void;
  /** 활성화된 도형 도구. null이면 도형 그리기 모드 아님. */
  activeShapeTool: ShapeType | null;
  onSelectShapeTool: (type: ShapeType | null) => void;
  shapeMode: ShapeMode;
  setShapeMode: (mode: ShapeMode) => void;
}

const SHAPES: { type: ShapeType; label: string; icon: React.ReactNode }[] = [
  { type: "rect", label: "사각형", icon: <Square size={18} /> },
  { type: "circle", label: "원", icon: <Circle size={18} /> },
  { type: "triangle", label: "삼각형", icon: <Triangle size={18} /> },
];

export default function DrawPanel({
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
  onOpenPicker,
  isDrawing,
  onTogglePen,
  activeShapeTool,
  onSelectShapeTool,
  shapeMode,
  setShapeMode,
}: DrawPanelProps) {
  return (
    <div className="space-y-6">
      {/* 도구: 펜 + 도형 4종 */}
      <div className="space-y-3 rounded-2xl border border-gray-100 bg-gray-50 p-4">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black text-gray-500">도구</span>
          {/* 채움/테두리 — 도형 전용 */}
          <div className="flex items-center rounded-full bg-white border border-gray-200 p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => setShapeMode("fill")}
              className={cn(
                "px-3 py-1 text-[10px] font-black rounded-full transition-all",
                shapeMode === "fill" ? "bg-[#2B2621] text-white" : "text-gray-400 hover:text-gray-600"
              )}
            >
              채움
            </button>
            <button
              type="button"
              onClick={() => setShapeMode("outline")}
              className={cn(
                "px-3 py-1 text-[10px] font-black rounded-full transition-all",
                shapeMode === "outline" ? "bg-[#2B2621] text-white" : "text-gray-400 hover:text-gray-600"
              )}
            >
              테두리
            </button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {/* 펜 도구 — 그리기 모드 토글. 드래그 후 잠시 멈췄다 떼면 직선으로 변환됨. */}
          <button
            type="button"
            onClick={onTogglePen}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 shadow-sm transition-all active:scale-95",
              isDrawing
                ? "bg-[#2B2621] border-[#2B2621] text-white"
                : "bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
            )}
            title={isDrawing ? "펜툴 끄기" : "펜툴로 그리기 (드래그 후 멈췄다 떼면 직선)"}
          >
            <Pencil size={18} style={{ color: isDrawing ? "#fff" : brushColor }} />
            <span className={cn("text-[10px] font-bold", isDrawing ? "text-white" : "text-gray-500")}>펜</span>
          </button>

          {/* 도형 3종 — 활성화 모드로 토글. 활성 상태에서 캔버스를 드래그하면 그 크기로 도형 생성. */}
          {SHAPES.map(({ type, label, icon }) => {
            const active = activeShapeTool === type;
            const useOutlineStyle = shapeMode === "outline";
            return (
              <button
                key={type}
                type="button"
                onClick={() => onSelectShapeTool(active ? null : type)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 shadow-sm transition-all active:scale-95",
                  active
                    ? "bg-[#2B2621] border-[#2B2621] text-white"
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                )}
                title={active ? `${label} 도구 끄기` : `${label} 그리기 (드래그로 크기 조절)`}
              >
                <span
                  style={{
                    color: active ? "#fff" : brushColor,
                    fill: useOutlineStyle ? "transparent" : (active ? "#fff" : brushColor),
                  }}
                >
                  {icon}
                </span>
                <span className={cn("text-[10px] font-bold", active ? "text-white" : "text-gray-500")}>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 브러쉬 두께 + 색상. 두께는 펜툴 사용 중일 때만 노출 (도형은 무관). */}
      <div className="space-y-4 rounded-2xl border border-gray-100 bg-gray-50 p-4">
        {isDrawing && (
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
        )}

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
