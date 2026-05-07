import React, { useState, useEffect } from "react";
import { ArrowUp, ArrowDown, Trash2, Bold, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Canvas } from "fabric";
import { cn } from "@/lib/utils";

interface TextPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  fontSize: number;
  setFontSize: (size: number) => void;
  onAddText: () => void;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
  updateTextProperty: (property: string, value: any) => void;
}

const PRESET_COLORS = [
  "#000000", "#FFFFFF", "#FF5A5A", "#FFB13C", "#FFE62D", 
  "#81E768", "#68D2E7", "#6B88FF", "#B67AFF", "#FF7AF5"
];

export default function TextPanel({
  fabricCanvas,
  selectedObject,
  fontSize,
  setFontSize,
  onAddText,
  updateOrder,
  deleteSelected,
  updateTextProperty,
}: TextPanelProps) {
  const [currentColor, setCurrentColor] = useState("#000000");
  const [isBold, setIsBold] = useState(false);

  // Sync UI with selected object
  useEffect(() => {
    if (selectedObject && (selectedObject.type === "i-text" || selectedObject.type === "text")) {
      setCurrentColor(selectedObject.fill as string || "#000000");
      setIsBold(selectedObject.fontWeight === "bold" || selectedObject.fontWeight === "900" || selectedObject.fontWeight === 700 || selectedObject.fontWeight === 900);
      
      // Also sync font size if it's a text object
      if (selectedObject.fontSize) {
        setFontSize(selectedObject.fontSize);
      }
    }
  }, [selectedObject, setFontSize]);

  const handleColorChange = (color: string) => {
    setCurrentColor(color);
    updateTextProperty("fill", color);
  };

  const handleBoldToggle = () => {
    const nextBold = !isBold;
    setIsBold(nextBold);
    updateTextProperty("fontWeight", nextBold ? "bold" : "normal");
  };

  const isTextSelected = selectedObject && (selectedObject.type === "i-text" || selectedObject.type === "text");

  return (
    <div className="space-y-6">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
        텍스트 설정
      </p>

      {isTextSelected && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          {/* 정렬 및 삭제 */}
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

          {/* 스타일 조절 */}
          <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-gray-500">글꼴 스타일</span>
              <button
                onClick={handleBoldToggle}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-xl font-black text-[10px] transition-all",
                  isBold 
                    ? "bg-[#2B2621] text-white" 
                    : "bg-white text-gray-600 border border-gray-200 shadow-sm"
                )}
              >
                <Bold size={14} />
                굵게
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-gray-500">색상 선택</span>
                <div className="flex items-center gap-2">
                  <div 
                    className="w-6 h-6 rounded-full border border-gray-200 shadow-sm" 
                    style={{ backgroundColor: currentColor }}
                  />
                  <label className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors">
                    <Palette size={14} className="text-gray-600" />
                    <input 
                      type="color" 
                      className="sr-only" 
                      value={currentColor}
                      onChange={(e) => handleColorChange(e.target.value)}
                    />
                  </label>
                </div>
              </div>
              
              <div className="grid grid-cols-5 gap-2">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => handleColorChange(color)}
                    className={cn(
                      "w-full aspect-square rounded-full border-2 transition-all active:scale-90",
                      currentColor === color ? "border-[#2B2621] scale-110 shadow-md" : "border-transparent"
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 공통 설정 (텍스트 추가 및 크기) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl">
          <span className="text-xs font-black text-gray-500">글씨 크기</span>
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                const newSize = Math.max(12, fontSize - 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              -
            </button>
            <span className="w-8 text-center font-black text-gray-800 tabular-nums">
              {fontSize}
            </span>
            <button
              onClick={() => {
                const newSize = Math.min(200, fontSize + 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              +
            </button>
          </div>
        </div>

        <Button
          onClick={onAddText}
          className="w-full h-16 bg-[#2B2621] text-white rounded-3xl font-black text-lg shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
        >
          <Palette size={20} />
          텍스트 추가
        </Button>
      </div>
    </div>
  );
}
