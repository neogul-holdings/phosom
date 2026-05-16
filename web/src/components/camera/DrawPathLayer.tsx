"use client";

import { useEffect, useRef } from "react";

export type DrawPathLayerOp = {
  op: "drawPath";
  x: number;
  y: number;
  width: number;
  height: number;
  path?: string;
  stroke?: string;
  strokeWidth?: number;
  fill?: string | null;
  opacity?: number;
  rotation?: number;
  angle?: number;
  dslScaleX?: number;
  pathOffsetX?: number;
  pathOffsetY?: number;
  globalCompositeOperation?: string;
  imageSource?: string;
};

type Props = {
  op: DrawPathLayerOp;
  canvasSize: { width: number; height: number };
  zIndex: number;
};

function drawVectorPath(
  ctx: CanvasRenderingContext2D,
  op: DrawPathLayerOp,
  canvasLogicalW: number,
  dslCanvasWidth: number
) {
  if (!op.path) return;
  const scale = canvasLogicalW / (dslCanvasWidth || 1080);
  const dx = op.x;
  const dy = op.y;
  const dw = op.width;
  const dh = op.height;

  ctx.save();
  ctx.globalAlpha = op.opacity ?? 1;
  ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";

  ctx.translate(dx + dw / 2, dy + dh / 2);
  const rot = op.rotation ?? op.angle ?? 0;
  if (rot) ctx.rotate((rot * Math.PI) / 180);

  const finalPathScale = (op.dslScaleX || 1) * scale;
  ctx.scale(finalPathScale, finalPathScale);
  ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));

  const p = new Path2D(op.path);
  // 채움(도형) — 펜툴 stroke과 달리 도형은 fill을 가짐
  if (op.fill && op.fill !== "transparent") {
    ctx.fillStyle = op.fill;
    ctx.fill(p);
  }
  if (op.stroke && op.stroke !== "transparent" && (op.strokeWidth ?? 0) > 0) {
    ctx.strokeStyle = op.stroke;
    ctx.lineWidth = (op.strokeWidth ?? 0) / (op.dslScaleX || 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(p);
  }
  ctx.restore();
}

/**
 * Renders a single drawPath op in document pixel space, stacked at the given z-index.
 * Used so path layers follow `operations` order (same as Fabric editor / result composite).
 */
export function DrawPathLayer({ op, canvasSize, zIndex }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cw = canvasSize.width;
    const ch = canvasSize.height;

    const paint = () => {
      const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      if (op.imageSource) {
        return;
      }
      drawVectorPath(ctx, op, cw, canvasSize.width);
    };

    paint();

    if (!op.imageSource) {
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      const dx = op.x;
      const dy = op.y;
      const dw = op.width;
      const dh = op.height;
      ctx.save();
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.translate(dx + dw / 2, dy + dh / 2);
      const rot = op.rotation ?? op.angle ?? 0;
      if (rot) ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    };
    img.onerror = () => {};
    img.src = op.imageSource;
    return () => {
      cancelled = true;
    };
  }, [op, canvasSize.width, canvasSize.height]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex }}
    />
  );
}
