import { useEffect } from "react";
import { Canvas, Line, Object as FabricObject } from "fabric";

interface UseFabricSnapProps {
  fabricCanvas: Canvas | null;
  canvasSize: { width: number; height: number };
  enabled?: boolean;
}

const MOVE_THRESHOLD = 6;
const ROTATE_SNAP_STEP = 45;
const ROTATE_THRESHOLD = 5;
const GUIDE_COLOR = "#FF3B7A";

type GuideObject = FabricObject & { __guide?: boolean };

function isGuide(o: FabricObject): boolean {
  return (o as GuideObject).__guide === true;
}

function clearGuides(canvas: Canvas) {
  const guides = canvas.getObjects().filter(isGuide);
  guides.forEach((g) => canvas.remove(g));
}

function addGuideLine(
  canvas: Canvas,
  isVertical: boolean,
  value: number,
  width: number,
  height: number,
) {
  const coords: [number, number, number, number] = isVertical
    ? [value, 0, value, height]
    : [0, value, width, value];
  const line = new Line(coords, {
    stroke: GUIDE_COLOR,
    strokeWidth: 1,
    selectable: false,
    evented: false,
    excludeFromExport: true,
    hoverCursor: "default",
    objectCaching: false,
  });
  (line as GuideObject).__guide = true;
  canvas.add(line);
  // Guidelines should stay on top so they're visible above other objects
  canvas.bringObjectToFront(line);
}

interface SnapTarget {
  value: number;
}

function computeSnap(
  moving: FabricObject,
  others: FabricObject[],
  canvasWidth: number,
  canvasHeight: number,
): { snapX: number | null; snapY: number | null } {
  const r = moving.getBoundingRect();

  const xTargets: SnapTarget[] = [
    { value: 0 },
    { value: canvasWidth / 2 },
    { value: canvasWidth },
  ];
  const yTargets: SnapTarget[] = [
    { value: 0 },
    { value: canvasHeight / 2 },
    { value: canvasHeight },
  ];

  for (const o of others) {
    const b = o.getBoundingRect();
    xTargets.push({ value: b.left });
    xTargets.push({ value: b.left + b.width / 2 });
    xTargets.push({ value: b.left + b.width });
    yTargets.push({ value: b.top });
    yTargets.push({ value: b.top + b.height / 2 });
    yTargets.push({ value: b.top + b.height });
  }

  const movingX = [
    r.left,
    r.left + r.width / 2,
    r.left + r.width,
  ];
  const movingY = [
    r.top,
    r.top + r.height / 2,
    r.top + r.height,
  ];

  let bestDx = 0;
  let bestDy = 0;
  let snapX: number | null = null;
  let snapY: number | null = null;

  for (const mp of movingX) {
    for (const t of xTargets) {
      const diff = t.value - mp;
      if (Math.abs(diff) < MOVE_THRESHOLD) {
        if (snapX === null || Math.abs(diff) < Math.abs(bestDx)) {
          bestDx = diff;
          snapX = t.value;
        }
      }
    }
  }

  for (const mp of movingY) {
    for (const t of yTargets) {
      const diff = t.value - mp;
      if (Math.abs(diff) < MOVE_THRESHOLD) {
        if (snapY === null || Math.abs(diff) < Math.abs(bestDy)) {
          bestDy = diff;
          snapY = t.value;
        }
      }
    }
  }

  if (snapX !== null) moving.set({ left: (moving.left ?? 0) + bestDx });
  if (snapY !== null) moving.set({ top: (moving.top ?? 0) + bestDy });
  moving.setCoords();

  return { snapX, snapY };
}

export function useFabricSnap({
  fabricCanvas,
  canvasSize,
  enabled = true,
}: UseFabricSnapProps) {
  useEffect(() => {
    if (!fabricCanvas || !enabled) return;

    const onMoving = (e: { target?: FabricObject }) => {
      const target = e.target;
      if (!target || isGuide(target)) return;
      clearGuides(fabricCanvas);

      const others = fabricCanvas
        .getObjects()
        .filter((o) => o !== target && !isGuide(o));

      const { snapX, snapY } = computeSnap(
        target,
        others,
        canvasSize.width,
        canvasSize.height,
      );

      if (snapX !== null) {
        addGuideLine(fabricCanvas, true, snapX, canvasSize.width, canvasSize.height);
      }
      if (snapY !== null) {
        addGuideLine(fabricCanvas, false, snapY, canvasSize.width, canvasSize.height);
      }
      fabricCanvas.requestRenderAll();
    };

    const onRotating = (e: { target?: FabricObject }) => {
      const target = e.target;
      if (!target) return;
      const raw = ((target.angle ?? 0) % 360 + 360) % 360;
      const nearest = Math.round(raw / ROTATE_SNAP_STEP) * ROTATE_SNAP_STEP;
      if (Math.abs(raw - nearest) < ROTATE_THRESHOLD) {
        target.set({ angle: nearest === 360 ? 0 : nearest });
      }
    };

    const onClear = () => {
      clearGuides(fabricCanvas);
      fabricCanvas.requestRenderAll();
    };

    fabricCanvas.on("object:moving", onMoving);
    fabricCanvas.on("object:rotating", onRotating);
    fabricCanvas.on("mouse:up", onClear);
    fabricCanvas.on("object:modified", onClear);
    fabricCanvas.on("selection:cleared", onClear);

    return () => {
      fabricCanvas.off("object:moving", onMoving);
      fabricCanvas.off("object:rotating", onRotating);
      fabricCanvas.off("mouse:up", onClear);
      fabricCanvas.off("object:modified", onClear);
      fabricCanvas.off("selection:cleared", onClear);
      clearGuides(fabricCanvas);
    };
  }, [fabricCanvas, canvasSize.width, canvasSize.height, enabled]);
}
