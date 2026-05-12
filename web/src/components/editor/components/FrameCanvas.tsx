import React from "react";
import { cn } from "@/lib/utils";

interface FrameCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  canvasSize: { width: number; height: number };
  deviceOrientation: "portrait" | "landscape";
  isDrawing: boolean;
  /** Fires when the user taps the grey padding around the frame (not the canvas). */
  onOuterPaddingClick: () => void;
  /** Fires when the user taps the HTML canvas while in drawing mode (bubbles from canvas). */
  onCanvasElementClick: () => void;
}

export default function FrameCanvas({
  canvasRef,
  canvasSize,
  deviceOrientation,
  isDrawing,
  onOuterPaddingClick,
  onCanvasElementClick,
}: FrameCanvasProps) {
  return (
    <div
      className={cn(
        "flex-1 min-h-0 relative flex items-center justify-center overflow-hidden",
        deviceOrientation === "landscape" ? "p-4" : "p-2"
      )}
      style={{ touchAction: isDrawing ? "none" : "auto" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onOuterPaddingClick();
        }
      }}
    >
      <div
        className="relative shadow-[0_30px_60px_-12px_rgba(0,0,0,0.3)] bg-white transition-all duration-500 ease-out"
        style={{
          width: canvasSize.width,
          height: canvasSize.height,
        }}
        onClick={(e) => {
          if (isDrawing && (e.target as HTMLElement).tagName === "CANVAS") {
            onCanvasElementClick();
          }
        }}
      >
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}
