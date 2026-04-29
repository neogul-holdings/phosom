import React, { useEffect } from "react";
import { Canvas, PencilBrush } from "fabric";
import { Pencil, Eraser } from "lucide-react";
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
  fabricCanvas,
  isDrawing,
  setIsDrawing,
  brushType,
  setBrushType,
  brushWidth,
  setBrushWidth,
  brushColor,
  setBrushColor,
}: DrawPanelProps) {
  // Update fabric brush when settings change
  useEffect(() => {
    if (fabricCanvas && isDrawing) {
      if (brushType === "pen") {
        fabricCanvas.isDrawingMode = true;
        if (!fabricCanvas.freeDrawingBrush || !(fabricCanvas.freeDrawingBrush instanceof PencilBrush)) {
          fabricCanvas.freeDrawingBrush = new PencilBrush(fabricCanvas);
        }
        fabricCanvas.freeDrawingBrush.width = brushWidth;
        fabricCanvas.freeDrawingBrush.color = brushColor;
      } else {
        // Eraser logic is handled via isDrawing && brushType === "eraser" 
        // in EditorView's internal fabric events or we can implement it here
        // For now, mirroring the existing logic
        fabricCanvas.isDrawingMode = true;
      }
    }
  }, [fabricCanvas, isDrawing, brushType, brushWidth, brushColor]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button
          onClick={() => {
            setIsDrawing(true);
            setBrushType("pen");
          }}
          className={cn(
            "flex-1 py-3 rounded-xl border-2 font-black transition-all flex items-center justify-center gap-2",
            brushType === "pen" && isDrawing
              ? "border-gray-900 bg-gray-900 text-white shadow-md"
              : "border-gray-100 bg-gray-50 text-gray-400",
          )}
        >
          <Pencil size={18} />펜
        </button>
        <button
          onClick={() => {
            setIsDrawing(true);
            setBrushType("eraser");
          }}
          className={cn(
            "flex-1 py-3 rounded-xl border-2 font-black transition-all flex items-center justify-center gap-2",
            brushType === "eraser" && isDrawing
              ? "border-gray-900 bg-gray-900 text-white shadow-md"
              : "border-gray-100 bg-gray-50 text-gray-400",
          )}
        >
          <Eraser size={18} />
          지우개
        </button>
      </div>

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
                "w-8 h-8 rounded-full border-2 transition-all flex-shrink-0 shadow-sm",
                brushColor === color
                  ? "border-gray-800 scale-110 shadow-md ring-2 ring-gray-100"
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
