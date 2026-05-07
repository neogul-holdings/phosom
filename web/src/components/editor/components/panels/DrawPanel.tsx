import React from "react";
import { Canvas } from "fabric";
import { cn } from "@/lib/utils";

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
  "#000000",
  "#FFFFFF",
  "#FF0000",
  "#0284c7",
  "#16a34a",
  "#eab308",
  "#9333ea",
  "#db2777",
  "#f97316",
];

export default function DrawPanel({
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
}: DrawPanelProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
          브러쉬 색상
        </p>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {BRUSH_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => setBrushColor(color)}
              className={cn(
                "w-8 h-8 rounded-full border-[3px] transition-all flex-shrink-0 shadow-sm",
                brushColor === color
                  ? "border-gray-900 shadow-md ring-2 ring-gray-200"
                  : "border-white",
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center px-1">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
            두께
          </p>
          <span className="text-[10px] font-black text-gray-700">
            {brushWidth}px
          </span>
        </div>
        <input
          type="range"
          min="1"
          max="100"
          value={brushWidth}
          onChange={(e) => setBrushWidth(parseInt(e.target.value))}
          className="w-full h-1.5 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-gray-900"
        />
      </div>
    </div>
  );
}
