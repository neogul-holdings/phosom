import React from "react";
import { Canvas } from "fabric";
import { Layers, Plus, ArrowUp, ArrowDown, Trash2, Square, Circle as CircleIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SlotPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  onAddSlot: (shape: "rect" | "circle") => void;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
}

export default function SlotPanel({
  fabricCanvas,
  selectedObject,
  onAddSlot,
  updateOrder,
  deleteSelected,
}: SlotPanelProps) {
  const slotCount =
    fabricCanvas
      ?.getObjects()
      .filter(
        (o: any) => o.name?.startsWith("slot") && !o.name?.includes("label"),
      ).length || 0;

  const isSlotSelected = selectedObject && (selectedObject as any).name?.startsWith("slot");

  return (
    <div className="space-y-6">
      {/* [1] 레이어 순서 및 삭제 도구 (슬롯 선택 시 표시) */}
      {isSlotSelected && (
        <div className="grid grid-cols-3 gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <button
            onClick={() => updateOrder("up")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
          >
            <ArrowUp size={14} />
            앞으로
          </button>
          <button
            onClick={() => updateOrder("down")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
          >
            <ArrowDown size={14} />
            뒤로
          </button>
          <button
            onClick={deleteSelected}
            className="h-10 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center gap-2 text-[10px] font-black text-red-600 transition-all border border-red-100 active:scale-95"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}

      {/* [2] 슬롯 관리 섹션 */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <div className="flex justify-between items-center px-1">
          <p className="text-[10px] font-black text-gray-500">
            영역 구성
          </p>
          <span className="text-[10px] font-black text-[#E55737] flex items-center gap-1">
            <Layers size={12} />
            {slotCount}개 영역
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onAddSlot("rect")}
            className="w-full h-20 rounded-xl bg-white border border-gray-200 shadow-sm flex flex-col items-center justify-center gap-1 group active:scale-[0.98] transition-all hover:bg-gray-50"
          >
            <Square size={18} className="text-[#E55737]" />
            <span className="text-[10px] font-black text-gray-600">사각형 영역</span>
          </button>
          <button
            onClick={() => onAddSlot("circle")}
            className="w-full h-20 rounded-xl bg-white border border-gray-200 shadow-sm flex flex-col items-center justify-center gap-1 group active:scale-[0.98] transition-all hover:bg-gray-50"
          >
            <CircleIcon size={18} className="text-[#E55737]" />
            <span className="text-[10px] font-black text-gray-600">원형 영역</span>
          </button>
        </div>
      </div>

      {/* [3] 도움말 섹션 */}
      <div className="p-4 rounded-2xl border border-dashed border-gray-200">
        <p className="text-[10px] font-black text-gray-400 mb-2">도움말</p>
        <p className="text-[11px] text-gray-500 font-medium leading-relaxed">
          영역을 자유롭게 배치하고 나만의 프레임을 완성해보세요. 사진 촬영 시 이 영역들에 인물이 나타납니다.
        </p>
      </div>
    </div>
  );
}
