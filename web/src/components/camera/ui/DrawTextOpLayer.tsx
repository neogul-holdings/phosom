"use client";

import type { CSSProperties } from "react";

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
  const rot = op.rotation ?? op.angle ?? 0;
  const align = (op.align as string) || "center";

  return (
    <div
      className="absolute pointer-events-none overflow-hidden flex flex-col justify-center items-stretch"
      style={{
        zIndex,
        left: `${(op.x / canvasSize.width) * 100}%`,
        top: `${(op.y / canvasSize.height) * 100}%`,
        width: `${(op.width / canvasSize.width) * 100}%`,
        height: `${(op.height / canvasSize.height) * 100}%`,
        transform: `rotate(${rot}deg)`,
        transformOrigin: "center",
        opacity: op.opacity ?? 1,
        boxSizing: "border-box",
        padding: "0.15em",
      }}
    >
      <div
        style={{
          width: "100%",
          fontSize: `${(Number(op.fontSize || 16) / canvasSize.width) * 100}cqw`,
          color: op.color,
          fontFamily: op.fontFamily || "inherit",
          fontWeight: op.weight || "normal",
          textAlign: (align as CSSProperties["textAlign"]) || "center",
          whiteSpace: "pre",
          lineHeight: 1.16,
        }}
      >
        {op.text ?? ""}
      </div>
    </div>
  );
}
