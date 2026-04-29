import React from "react";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Canvas } from "fabric";

interface TextPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  fontSize: number;
  setFontSize: (size: number) => void;
  onAddText: () => void;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
}

export default function TextPanel({
  fabricCanvas,
  selectedObject,
  fontSize,
  setFontSize,
  onAddText,
  updateOrder,
  deleteSelected,
}: TextPanelProps) {
  return (
    <div className="space-y-4">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
        텍스트 설정
      </p>

      {selectedObject && selectedObject.type === "i-text" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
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
          </div>
          <button
            onClick={deleteSelected}
            className="w-full h-10 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center gap-2 text-[10px] font-black text-red-600 transition-all border border-red-100 active:scale-95"
          >
            <Trash2 size={14} />
            삭제하기
          </button>
        </div>
      )}

      <div className="flex items-center justify-between px-2 bg-gray-50 p-4 rounded-2xl">
        <span className="text-xs font-black text-gray-500">글씨 크기</span>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setFontSize(Math.max(12, fontSize - 4))}
            className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold"
          >
            -
          </button>
          <span className="w-8 text-center font-black text-gray-800">
            {fontSize}
          </span>
          <button
            onClick={() => setFontSize(Math.min(200, fontSize + 4))}
            className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold"
          >
            +
          </button>
        </div>
      </div>
      <Button
        onClick={onAddText}
        className="w-full h-16 bg-[#2B2621] text-white rounded-3xl font-black text-lg shadow-lg active:scale-[0.98] transition-transform"
      >
        텍스트 추가
      </Button>
    </div>
  );
}
