import React from "react";
import { Canvas } from "fabric";
import { Layers, Plus, ArrowUp, ArrowDown } from "lucide-react";

interface SlotPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  onAddSlot: () => void;
  onUpdateOrder: (direction: "up" | "down") => void;
}

export default function SlotPanel({
  fabricCanvas,
  selectedObject,
  onAddSlot,
  onUpdateOrder,
}: SlotPanelProps) {
  const slotCount =
    fabricCanvas
      ?.getObjects()
      .filter(
        (o: any) => o.name?.startsWith("slot") && !o.name?.includes("label"),
      ).length || 0;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
          레이어 및 영역 구성
        </p>
        <span className="text-[10px] font-black text-[#E55737] flex items-center gap-1">
          <Layers size={12} />
          영역 {slotCount}개
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <button
          onClick={onAddSlot}
          className="h-24 rounded-3xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 group active:scale-[0.98] transition-all"
        >
          <Plus
            size={20}
            className="text-gray-400 group-hover:scale-110 transition-transform"
          />
          <span className="text-[11px] font-black text-gray-500">영역 추가</span>
        </button>
      </div>

      {selectedObject && (
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button
            onClick={() => onUpdateOrder("up")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
          >
            <ArrowUp size={14} />
            앞으로 보내기
          </button>
          <button
            onClick={() => onUpdateOrder("down")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
          >
            <ArrowDown size={14} />
            뒤로 보내기
          </button>
        </div>
      )}

      <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
          도움말
        </p>
        <p className="text-[11px] text-gray-500 font-medium leading-relaxed">
          영역을 자유롭게 배치하고 우측 상단 '저장' 버튼을 눌러
          <br />
          나만의 인생네컷 촬영을 시작해보세요!
        </p>
      </div>
    </div>
  );
}
