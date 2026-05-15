import { useEffect } from "react";
import { Canvas, Rect, Circle, Triangle, Object as FabricObject } from "fabric";
import type { ShapeType, ShapeMode } from "./useCanvasObjects";

interface UseShapeDrawingProps {
  fabricCanvas: Canvas | null;
  activeShapeTool: ShapeType | null;
  brushColor: string;
  shapeMode: ShapeMode;
  saveToHistory: (canvas: Canvas | null) => void;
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
    // fabric이 입력을 잡는 상단 캔버스 엘리먼트
    const upper = (fabricCanvas as unknown as { upperCanvasEl?: HTMLCanvasElement }).upperCanvasEl;
    if (!upper) return;

    // 도형 모드 동안 fabric의 선택/타겟 찾기 끄기
    const fc = fabricCanvas as unknown as {
      selection: boolean;
      skipTargetFind: boolean;
      defaultCursor: string;
      hoverCursor: string;
    };
    const prev = {
      selection: fc.selection,
      skipTargetFind: fc.skipTargetFind,
      defaultCursor: fc.defaultCursor,
      hoverCursor: fc.hoverCursor,
    };
    fc.selection = false;
    fc.skipTargetFind = true;
    fc.defaultCursor = "crosshair";
    fc.hoverCursor = "crosshair";
    fabricCanvas.discardActiveObject();
    fabricCanvas.requestRenderAll();

    let startPoint: Pt | null = null;
    let preview: FabricObject | null = null;
    let isDown = false;

    // 화면 좌표 → fabric scene 좌표. fabric.canvas.width/height는 logical 단위.
    const getPoint = (e: PointerEvent): Pt => {
      const rect = upper.getBoundingClientRect();
      const logicalW = (fabricCanvas.width ?? rect.width) || 1;
      const logicalH = (fabricCanvas.height ?? rect.height) || 1;
      return {
        x: ((e.clientX - rect.left) / rect.width) * logicalW,
        y: ((e.clientY - rect.top) / rect.height) * logicalH,
      };
    };

    const buildPreview = (left: number, top: number, w: number, h: number): FabricObject => {
      const isOutline = shapeMode === "outline";
      const fill = isOutline ? "transparent" : (brushColor || "#000000");
      const stroke = isOutline ? (brushColor || "#000000") : (brushColor || "#000000");
      const strokeWidth = isOutline ? DEFAULT_STROKE_WIDTH : 1;

      const common = {
        left,
        top,
        originX: "left" as const,
        originY: "top" as const,
        fill,
        stroke,
        strokeWidth,
        objectCaching: false,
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

    const onPointerDown = (e: PointerEvent) => {
      isDown = true;
      startPoint = getPoint(e);
      preview = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown || !startPoint) return;
      const p = getPoint(e);
      const w = Math.abs(p.x - startPoint.x);
      const h = Math.abs(p.y - startPoint.y);
      const left = Math.min(startPoint.x, p.x);
      const top = Math.min(startPoint.y, p.y);
      if (w < 1 || h < 1) return;

      if (!preview) {
        preview = buildPreview(left, top, w, h);
        fabricCanvas.add(preview);
        fabricCanvas.bringObjectToFront(preview);
      } else {
        updatePreview(left, top, w, h);
      }
      fabricCanvas.requestRenderAll();
    };

    const onPointerUp = () => {
      isDown = false;
      if (!preview) {
        startPoint = null;
        return;
      }
      preview.set({
        objectCaching: true,
      });
      (preview as unknown as { name?: string }).name = "shape";
      // 도구가 활성인 동안에는 새로 그린 도형을 active로 만들지 않음.
      // active 상태면 selection controls(크기/회전/X 버튼)가 떠서 연속 그리기를 방해함.
      fabricCanvas.discardActiveObject();
      preview = null;
      startPoint = null;
      fabricCanvas.requestRenderAll();
      saveToHistory(fabricCanvas);
      onShapeDrawn?.();
    };

    upper.addEventListener("pointerdown", onPointerDown);
    upper.addEventListener("pointermove", onPointerMove);
    upper.addEventListener("pointerup", onPointerUp);
    upper.addEventListener("pointercancel", onPointerUp);

    return () => {
      upper.removeEventListener("pointerdown", onPointerDown);
      upper.removeEventListener("pointermove", onPointerMove);
      upper.removeEventListener("pointerup", onPointerUp);
      upper.removeEventListener("pointercancel", onPointerUp);
      if (preview) {
        fabricCanvas.remove(preview as unknown as Parameters<Canvas["remove"]>[0]);
      }
      fc.selection = prev.selection;
      fc.skipTargetFind = prev.skipTargetFind;
      fc.defaultCursor = prev.defaultCursor;
      fc.hoverCursor = prev.hoverCursor;
      fabricCanvas.requestRenderAll();
    };
  }, [fabricCanvas, activeShapeTool, brushColor, shapeMode, saveToHistory, onShapeDrawn]);
}
