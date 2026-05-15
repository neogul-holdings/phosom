import { useEffect } from "react";
import { Canvas, Rect, Circle, Triangle, Object as FabricObject } from "fabric";
import type { ShapeType, ShapeMode } from "./useCanvasObjects";

interface UseShapeDrawingProps {
  fabricCanvas: Canvas | null;
  /** 도형 도구 활성 상태. null이면 비활성 — 펜툴/선택 모드로 빠짐. */
  activeShapeTool: ShapeType | null;
  brushColor: string;
  shapeMode: ShapeMode;
  saveToHistory: (canvas: Canvas | null) => void;
  /** 도형 그리기 완료 후 호출. 보통 도구를 유지하지만 필요하면 외부에서 토글 가능. */
  onShapeDrawn?: () => void;
}

interface Pt { x: number; y: number }

const DEFAULT_STROKE_WIDTH = 4;

export function useShapeDrawing({
  fabricCanvas,
  activeShapeTool,
  brushColor,
  shapeMode,
  saveToHistory,
  onShapeDrawn,
}: UseShapeDrawingProps) {
  useEffect(() => {
    if (!fabricCanvas || !activeShapeTool) return;

    // 도형 모드에선 기존 객체 선택을 막아 드래그가 도형 생성으로 해석되게 함
    const prevSelection = fabricCanvas.selection;
    fabricCanvas.selection = false;
    fabricCanvas.discardActiveObject();
    fabricCanvas.requestRenderAll();

    let startPoint: Pt | null = null;
    let preview: FabricObject | null = null;

    const getPointer = (e: { e: Event }): Pt => {
      const p = (fabricCanvas as unknown as { getPointer: (e: Event) => Pt }).getPointer(e.e);
      return { x: p.x, y: p.y };
    };

    const buildPreview = (left: number, top: number, w: number, h: number): FabricObject => {
      const isOutline = shapeMode === "outline";
      const fillVal = isOutline ? "transparent" : brushColor;
      const strokeVal = isOutline ? brushColor : undefined;
      const strokeWidthVal = isOutline ? DEFAULT_STROKE_WIDTH : 0;

      const common = {
        left,
        top,
        originX: "left" as const,
        originY: "top" as const,
        fill: fillVal,
        stroke: strokeVal,
        strokeWidth: strokeWidthVal,
        selectable: false,
        evented: false,
        excludeFromExport: true,
      };

      let shape: FabricObject;
      if (activeShapeTool === "circle") {
        const r = Math.max(w, h) / 2;
        shape = new Circle({ ...common, radius: r });
      } else if (activeShapeTool === "triangle") {
        shape = new Triangle({ ...common, width: w, height: h });
      } else {
        shape = new Rect({ ...common, width: w, height: h });
      }
      (shape as unknown as { __guide?: boolean }).__guide = true;
      (shape as unknown as { name?: string }).name = "shape-preview";
      return shape;
    };

    const updatePreview = (left: number, top: number, w: number, h: number) => {
      if (!preview) return;
      if (activeShapeTool === "circle") {
        const r = Math.max(w, h) / 2;
        (preview as Circle).set({ left, top, radius: r });
      } else {
        (preview as Rect | Triangle).set({ left, top, width: w, height: h });
      }
      preview.setCoords();
    };

    const onMouseDown = (e: { e: Event }) => {
      startPoint = getPointer(e);
      preview = null;
    };

    const onMouseMove = (e: { e: Event }) => {
      if (!startPoint) return;
      const p = getPointer(e);
      const w = Math.abs(p.x - startPoint.x);
      const h = Math.abs(p.y - startPoint.y);
      const left = Math.min(startPoint.x, p.x);
      const top = Math.min(startPoint.y, p.y);
      if (w < 1 || h < 1) return;

      if (!preview) {
        preview = buildPreview(left, top, w, h);
        fabricCanvas.add(preview);
      } else {
        updatePreview(left, top, w, h);
      }
      fabricCanvas.requestRenderAll();
    };

    const onMouseUp = () => {
      if (!preview) {
        startPoint = null;
        return;
      }
      // 임시 → 영구 객체로 승격
      (preview as unknown as { __guide?: boolean }).__guide = false;
      preview.set({
        selectable: true,
        evented: true,
        excludeFromExport: false,
      });
      (preview as unknown as { name?: string }).name = "shape";
      fabricCanvas.setActiveObject(preview);
      preview = null;
      startPoint = null;
      fabricCanvas.requestRenderAll();
      saveToHistory(fabricCanvas);
      onShapeDrawn?.();
    };

    fabricCanvas.on("mouse:down", onMouseDown);
    fabricCanvas.on("mouse:move", onMouseMove);
    fabricCanvas.on("mouse:up", onMouseUp);

    return () => {
      fabricCanvas.off("mouse:down", onMouseDown);
      fabricCanvas.off("mouse:move", onMouseMove);
      fabricCanvas.off("mouse:up", onMouseUp);
      // 진행 중 미리보기 정리
      if (preview) {
        fabricCanvas.remove(preview as unknown as Parameters<Canvas["remove"]>[0]);
      }
      fabricCanvas.selection = prevSelection;
      fabricCanvas.requestRenderAll();
    };
  }, [fabricCanvas, activeShapeTool, brushColor, shapeMode, saveToHistory, onShapeDrawn]);
}
