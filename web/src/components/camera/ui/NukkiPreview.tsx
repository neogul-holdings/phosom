import React, { useEffect, useRef } from "react";

export const NukkiPreview = ({
  virtualCanvasRef,
  slot,
  facingMode,
  isMirror,
  isFull,
}: {
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot?: any;
  frameType?: any;
  facingMode?: "user" | "environment";
  isMirror?: boolean;
  width?: number;
  height?: number;
  isFull?: boolean;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animationFrame: number;
    const render = () => {
      if (canvasRef.current && virtualCanvasRef.current) {
        const targetCanvas = canvasRef.current;
        const sourceCanvas = virtualCanvasRef.current;
        const targetCtx = targetCanvas.getContext("2d", { alpha: true });

        if (targetCtx && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
          if (targetCanvas.width !== sourceCanvas.width) {
            targetCanvas.width = sourceCanvas.width;
            targetCanvas.height = sourceCanvas.height;
          }

          targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
          targetCtx.drawImage(sourceCanvas, 0, 0);
        }
      }
      animationFrame = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animationFrame);
  }, [virtualCanvasRef, facingMode]);

  return (
    <div className="w-full h-full relative overflow-hidden">
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover"
        style={{
          filter: isFull ? "brightness(1.1) contrast(1.05)" : "none",
          imageRendering: "auto",
          transform:
            isMirror || facingMode === "user"
              ? `rotate(${slot?.angle || 0}deg) scaleX(-1)`
              : `rotate(${slot?.angle || 0}deg)`,
        }}
      />
    </div>
  );
};
