import React from "react";
import { Canvas } from "fabric";
import { cn } from "@/lib/utils";
import { Pencil, Pen, Eraser, Palette } from "lucide-react";

interface DrawPanelProps {
  fabricCanvas: Canvas | null;
  isDrawing: boolean;
  setIsDrawing: (val: boolean) => void;
  brushType: "pen" | "pencil" | "eraser";
  setBrushType: (type: "pen" | "pencil" | "eraser") => void;
  brushWidth: number;
  setBrushWidth: (width: number) => void;
  brushColor: string;
  setBrushColor: (color: string) => void;
  eraserMode: "stroke" | "area";
  setEraserMode: (mode: "stroke" | "area") => void;
}

const BRUSH_COLORS = [
  "#000000", "#FFFFFF", "#FF5A5A", "#FFB13C", "#FFE62D", 
  "#81E768", "#68D2E7", "#6B88FF", "#B67AFF", "#FF7AF5"
];

export default function DrawPanel({
  brushType,
  setBrushType,
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
}: DrawPanelProps) {
  return (
    <div className="space-y-5">
      {/* [1] 두께 조절 섹션 */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <div className="flex justify-between items-center px-1">
          <p className="text-[10px] font-black text-gray-500">
            브러쉬 두께
          </p>
          <span className="text-[10px] font-black text-gray-800 tabular-nums">
            {brushWidth}px
          </span>
        </div>
        <input
          type="range"
          min="1"
          max="100"
          value={brushWidth}
          onChange={(e) => setBrushWidth(parseInt(e.target.value))}
          className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-900"
        />
      </div>

      {/* [3] 색상 선택 섹션 (커스텀 피커 포함) */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-gray-500">색상 선택</span>
            <div 
              className="w-3 h-3 rounded-full border border-gray-200 shadow-sm" 
              style={{ backgroundColor: brushColor }}
            />
          </div>
          <label className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors">
            <Palette size={12} className="text-gray-600" />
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
              onClick={() => setBrushColor(color)}
              className={cn(
                "w-6 h-6 rounded-full border transition-all active:scale-90",
                brushColor === color ? "border-gray-900 scale-110 shadow-md" : "border-transparent shadow-sm"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
