import React from "react";
import { cn } from "@/lib/utils";

interface FrameCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  canvasSize: { width: number; height: number };
  deviceOrientation: "portrait" | "landscape";
  isDrawing: boolean;
  onCanvasClick: (e: React.MouseEvent) => void;
}

export default function FrameCanvas({
  canvasRef,
  canvasSize,
  deviceOrientation,
  isDrawing,
  onCanvasClick,
}: FrameCanvasProps) {
  return (
    <div
      className={cn(
        "flex-1 relative flex items-center justify-center overflow-hidden",
        deviceOrientation === "landscape" ? "p-12" : "p-6"
      )}
      style={{ touchAction: isDrawing ? "none" : "auto" }}
      onClick={onCanvasClick}
    >
      <div
        className="relative shadow-[0_20px_50px_rgba(0,0,0,0.2)] bg-white transition-all duration-500"
        style={{ width: canvasSize.width, height: canvasSize.height }}
      >
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
