"use client";

import { useEffect, useRef } from "react";
import { fillDrawTextOpMultiline } from "../utils/drawTextOpCanvas";

export function DrawTextOpLayer({
  op,
  canvasSize,
  zIndex,
}: {
  op: {
    text?: string;
    fontSize?: number;
    color?: string;
    fontFamily?: string;
    weight?: string;
    fontStyle?: string;
    stroke?: string;
    strokeWidth?: number;
    textBackgroundColor?: string;
    align?: string;
    rotation?: number;
    angle?: number;
    opacity?: number;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  canvasSize: { width: number; height: number };
  zIndex: number;
}) {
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

      const dx = op.x;
      const dy = op.y;
      const dw = op.width;
      const dh = op.height;

      ctx.save();
      ctx.translate(dx + dw / 2, dy + dh / 2);
      const rot = op.rotation ?? op.angle ?? 0;
      if (rot) ctx.rotate((rot * Math.PI) / 180);

      // scale = 1로 결과화면 합성 방식과 동일하게 1080 논리해상도 기준 드로잉 수행
      fillDrawTextOpMultiline(ctx, op, 1, dw, dh);
      ctx.restore();
    };

    paint();
  }, [op, canvasSize.width, canvasSize.height]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex }}
    />
  );
}
