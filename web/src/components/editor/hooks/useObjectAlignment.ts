import { useCallback } from "react";
import { Canvas } from "fabric";

export type AlignMode =
  | "left"
  | "centerH"
  | "right"
  | "top"
  | "middle"
  | "bottom";

interface UseObjectAlignmentProps {
  fabricCanvas: Canvas | null;
  saveToHistory: (canvas: Canvas | null) => void;
}

export function useObjectAlignment({
  fabricCanvas,
  saveToHistory,
}: UseObjectAlignmentProps) {
  return useCallback(
    (mode: AlignMode) => {
      if (!fabricCanvas) return;
      const obj = fabricCanvas.getActiveObject();
      if (!obj) return;

      const r = obj.getBoundingRect();
      const cw = fabricCanvas.width ?? 0;
      const ch = fabricCanvas.height ?? 0;

      let dx = 0;
      let dy = 0;
      switch (mode) {
        case "left":
          dx = -r.left;
          break;
        case "centerH":
          dx = cw / 2 - (r.left + r.width / 2);
          break;
        case "right":
          dx = cw - (r.left + r.width);
          break;
        case "top":
          dy = -r.top;
          break;
        case "middle":
          dy = ch / 2 - (r.top + r.height / 2);
          break;
        case "bottom":
          dy = ch - (r.top + r.height);
          break;
      }

      obj.set({
        left: (obj.left ?? 0) + dx,
        top: (obj.top ?? 0) + dy,
      });
      obj.setCoords();
      fabricCanvas.requestRenderAll();
      saveToHistory(fabricCanvas);
    },
    [fabricCanvas, saveToHistory],
  );
}
