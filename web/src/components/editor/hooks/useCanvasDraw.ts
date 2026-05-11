import { useState, useCallback, useEffect } from "react";
import { Canvas, PencilBrush } from "fabric";

export function useCanvasDraw(fabricCanvas: Canvas | null, frameColor: string) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushWidth, setBrushWidth] = useState(5);
  const [brushType, setBrushType] = useState<"pen" | "pencil" | "eraser">("pen");
  const [eraserMode, setEraserMode] = useState<"stroke" | "area">("stroke");

  const toggleDrawing = useCallback((drawingMode: boolean, color: string, width: number, type: string, currentFrameColor: string) => {
    if (!fabricCanvas) return;
    
    fabricCanvas.isDrawingMode = drawingMode;
    
    if (drawingMode) {
      const brush = new PencilBrush(fabricCanvas);
      brush.width = width;
      
      if (type === "eraser") {
        brush.color = currentFrameColor;
        (brush as any).globalCompositeOperation = 'destination-out';
      } else {
        brush.color = color;
        (brush as any).globalCompositeOperation = 'source-over';
      }
      
      fabricCanvas.freeDrawingBrush = brush;
    }
    
    fabricCanvas.renderAll();
  }, [fabricCanvas]);

  // Sync drawing settings when they change
  useEffect(() => {
    if (isDrawing) {
      toggleDrawing(true, brushColor, brushWidth, brushType, frameColor);
    } else if (fabricCanvas) {
      fabricCanvas.isDrawingMode = false;
    }
  }, [isDrawing, brushColor, brushWidth, brushType, frameColor, toggleDrawing, fabricCanvas]);

  return {
    isDrawing,
    setIsDrawing,
    brushColor,
    setBrushColor,
    brushWidth,
    setBrushWidth,
    brushType,
    setBrushType,
    eraserMode,
    setEraserMode,
    toggleDrawing
  };
}
