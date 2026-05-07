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
      {/* 
        [1] 레이어 순서 및 삭제 도구
        사용자가 선택한 텍스트의 겹침 순서를 변경하거나 삭제할 수 있는 기능입니다.
        기존 2줄 구조에서 1줄(3열) 구조로 변경하여 공간 효율을 높였습니다.
      */}
      {isTextSelected && (
        <div className="grid grid-cols-3 gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <button
            onClick={() => updateOrder("up")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
            title="앞으로 가져오기"
          >
            <ArrowUp size={14} />
            앞으로
          </button>
          <button
            onClick={() => updateOrder("down")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
            title="뒤로 보내기"
          >
            <ArrowDown size={14} />
            뒤로
          </button>
          <button
            onClick={deleteSelected}
            className="h-10 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center gap-2 text-[10px] font-black text-red-600 transition-all border border-red-100 active:scale-95"
            title="삭제하기"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}

      {/* 
        [2] 글꼴 스타일 및 크기 설정
        굵기 토글과 크기 조절 버튼을 한 줄에 배치하여 직관적인 조작이 가능하도록 했습니다.
      */}
      <div className="flex items-center gap-2">
        {/* 글꼴 스타일 (굵게) */}
        <div className="flex-1 flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl">
          <span className="text-[10px] font-black text-gray-500">스타일</span>
          <button
            onClick={handleBoldToggle}
            className={cn(
              "p-1.5 rounded-lg transition-all",
              isBold 
                ? "bg-[#2B2621] text-white" 
                : "bg-white text-gray-400 border border-gray-200 shadow-sm"
            )}
          >
            <Bold size={14} />
          </button>
        </div>

        {/* 글씨 크기 조절 */}
        <div className="flex-[1.5] flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl">
          <span className="text-[10px] font-black text-gray-500">크기</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const newSize = Math.max(12, fontSize - 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center text-xs font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              -
            </button>
            <span className="w-6 text-center text-[10px] font-black text-gray-800 tabular-nums">
              {fontSize}
            </span>
            <button
              onClick={() => {
                const newSize = Math.min(200, fontSize + 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center text-xs font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* 
        [3] 색상 선택 영역
        사용자가 텍스트 색상을 빠르게 바꿀 수 있도록 프리셋 컬러와 커스텀 피커를 제공합니다.
      */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-gray-500">색상 선택</span>
            <div 
              className="w-3 h-3 rounded-full border border-gray-200 shadow-sm" 
              style={{ backgroundColor: currentColor }}
            />
          </div>
          <label className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors">
            <Palette size={12} className="text-gray-600" />
            <input 
              type="color" 
              className="sr-only" 
              value={currentColor}
              onChange={(e) => handleColorChange(e.target.value)}
            />
          </label>
        </div>
        
        {/* 컬러 팔레트: 한 줄에 더 많은 색상을 배치하여 공간을 절약함 */}
        <div className="flex flex-wrap gap-2">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => handleColorChange(color)}
              className={cn(
                "w-6 h-6 rounded-full border transition-all active:scale-90",
                currentColor === color ? "border-[#2B2621] scale-110 shadow-md" : "border-transparent"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>

      {/* 
        [4] 텍스트 추가 버튼
        새로운 텍스트 객체를 캔버스에 생성합니다.
      */}
      <Button
        onClick={onAddText}
        className="w-full h-14 bg-[#2B2621] text-white rounded-2xl font-black text-sm shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
      >
        <Palette size={16} />
        새 텍스트 추가
      </Button>
    </div>
  );
}
