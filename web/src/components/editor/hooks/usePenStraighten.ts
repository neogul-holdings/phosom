import { useEffect } from "react";
import { Canvas, Line } from "fabric";

interface UsePenStraightenProps {
  fabricCanvas: Canvas | null;
  /** 마지막 움직임 이후 이만큼(ms) 멈추면 미리보기 직선 표시 */
  holdMs?: number;
  /** 시작↔끝 직선 거리가 이보다 짧으면 변환 무시 */
  minDragDistance?: number;
}

type PathCmd = (string | number)[];
interface PathLike {
  path?: PathCmd[];
  stroke?: string;
  strokeWidth?: number;
}

interface Pt { x: number; y: number }

export function usePenStraighten({
  fabricCanvas,
  holdMs = 500,
  minDragDistance = 16,
}: UsePenStraightenProps) {
  useEffect(() => {
    if (!fabricCanvas) return;
    const upper = (fabricCanvas as unknown as { upperCanvasEl?: HTMLCanvasElement }).upperCanvasEl;
    if (!upper) return;

    let isDown = false;
    let startPoint: Pt | null = null;
    let currentPoint: Pt | null = null;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let previewLine: Line | null = null;
    let previewActive = false;

    const getPoint = (e: PointerEvent): Pt => {
      const fn = (fabricCanvas as unknown as { getPointer?: (e: Event) => Pt }).getPointer;
      if (fn) {
        const p = fn.call(fabricCanvas, e);
        return { x: p.x, y: p.y };
      }
      return { x: e.offsetX, y: e.offsetY };
    };

    const hidePreview = () => {
      if (previewLine) {
        fabricCanvas.remove(previewLine as unknown as Parameters<Canvas["remove"]>[0]);
        previewLine = null;
        fabricCanvas.requestRenderAll();
      }
      previewActive = false;
    };

    const showPreview = () => {
      if (!startPoint || !currentPoint) return;
      const brush = (fabricCanvas as unknown as { freeDrawingBrush?: { color?: string; width?: number } }).freeDrawingBrush;
      const color = brush?.color ?? "#000000";
      const width = brush?.width ?? 4;
      const line = new Line(
        [startPoint.x, startPoint.y, currentPoint.x, currentPoint.y],
        {
          stroke: color,
          strokeWidth: width,
          strokeDashArray: [width * 2, width],
          opacity: 0.85,
          selectable: false,
          evented: false,
          excludeFromExport: true,
        },
      );
      (line as unknown as { __guide?: boolean }).__guide = true;
      fabricCanvas.add(line);
      fabricCanvas.bringObjectToFront(line as unknown as Parameters<Canvas["bringObjectToFront"]>[0]);
      previewLine = line;
      previewActive = true;
      fabricCanvas.requestRenderAll();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!fabricCanvas.isDrawingMode) return;
      isDown = true;
      hidePreview();
      startPoint = getPoint(e);
      currentPoint = startPoint;
      if (holdTimer) clearTimeout(holdTimer);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown || !fabricCanvas.isDrawingMode) return;
      currentPoint = getPoint(e);
      // 움직였으니 기존 미리보기는 무효. 다시 타이머 시작.
      if (previewActive) hidePreview();
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(showPreview, holdMs);
    };

    const onPointerUp = () => {
      isDown = false;
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    upper.addEventListener("pointerdown", onPointerDown);
    upper.addEventListener("pointermove", onPointerMove);
    upper.addEventListener("pointerup", onPointerUp);
    upper.addEventListener("pointercancel", onPointerUp);

    const onPathCreated = (e: unknown) => {
      const wasHold = previewActive;
      const sp = startPoint;
      const ep = currentPoint;
      hidePreview();
      startPoint = null;
      currentPoint = null;

      if (!wasHold || !sp || !ep) return;
      if (Math.hypot(ep.x - sp.x, ep.y - sp.y) < minDragDistance) return;

      const path = (e as { path: PathLike }).path;
      fabricCanvas.remove(path as unknown as Parameters<Canvas["remove"]>[0]);
      const line = new Line([sp.x, sp.y, ep.x, ep.y], {
        stroke: path.stroke ?? "#000000",
        strokeWidth: path.strokeWidth ?? 4,
      });
      fabricCanvas.add(line);
      fabricCanvas.requestRenderAll();
    };

    (fabricCanvas as unknown as { on: (e: string, h: (a: unknown) => void) => void }).on(
      "path:created",
      onPathCreated,
    );

    return () => {
      upper.removeEventListener("pointerdown", onPointerDown);
      upper.removeEventListener("pointermove", onPointerMove);
      upper.removeEventListener("pointerup", onPointerUp);
      upper.removeEventListener("pointercancel", onPointerUp);
      (fabricCanvas as unknown as { off: (e: string, h: (a: unknown) => void) => void }).off(
        "path:created",
        onPathCreated,
      );
      if (holdTimer) clearTimeout(holdTimer);
      hidePreview();
    };
  }, [fabricCanvas, holdMs, minDragDistance]);
}
