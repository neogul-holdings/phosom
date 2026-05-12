import { useState, useCallback, useEffect } from "react";
import { Canvas, PencilBrush } from "fabric";

export function useCanvasDraw(fabricCanvas: Canvas | null) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushWidth, setBrushWidth] = useState(5);

  const toggleDrawing = useCallback(
    (drawingMode: boolean, color: string, width: number) => {
      if (!fabricCanvas) return;

      fabricCanvas.isDrawingMode = drawingMode;

      if (drawingMode) {
        fabricCanvas.discardActiveObject();
        const brush = new PencilBrush(fabricCanvas);
        brush.width = width;
        brush.color = color;
        (brush as any).globalCompositeOperation = "source-over";
        (brush as any).opacity = 1;
        fabricCanvas.freeDrawingBrush = brush;
      }

      fabricCanvas.renderAll();
    },
    [fabricCanvas]
  );

  useEffect(() => {
    if (isDrawing) {
      toggleDrawing(true, brushColor, brushWidth);
    } else if (fabricCanvas) {
      fabricCanvas.isDrawingMode = false;
    }
  }, [isDrawing, brushColor, brushWidth, toggleDrawing, fabricCanvas]);

  return {
    isDrawing,
    setIsDrawing,
    brushColor,
    setBrushColor,
    brushWidth,
    setBrushWidth,
    toggleDrawing,
  };
}
