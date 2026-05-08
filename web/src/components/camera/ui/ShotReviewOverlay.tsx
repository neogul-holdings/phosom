import { useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { FrameType, FrameData } from "../types";
import { getSlotRect } from "../utils/slotUtils";

interface ShotReviewOverlayProps {
  pendingShot: string | null;
  selectedFrameType: FrameType | null;
  frameData: FrameData | null;
  shots: string[];
  isFrameLandscape: boolean;
  confirmShot: () => void;
  retakeShot: () => void;
  isNukkiMode?: boolean;
}

export function ShotReviewOverlay({
  pendingShot,
  selectedFrameType,
  frameData,
  shots,
  isFrameLandscape,
  confirmShot,
  retakeShot,
  isNukkiMode,
}: ShotReviewOverlayProps) {
  const pathCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (pathCanvasRef.current && selectedFrameType?.operations) {
      const canvas = pathCanvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      
      const canvasSize = selectedFrameType.canvasSize || { width: 1080, height: 1920 };
      canvas.width = canvasSize.width;
      canvas.height = canvasSize.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const pathOps = selectedFrameType.operations.filter((op: any) => op.op === "drawPath");
      const totalW = canvas.width;
      const totalH = canvas.height;

      const drawAllPaths = async () => {
        for (const op of pathOps) {
          const dx = op.x;
          const dy = op.y;
          const dw = op.width;
          const dh = op.height;

          // 배율 계산
          const currentCanvasScale = totalW / (selectedFrameType.canvasSize?.width || 1080);
          let finalScale = (op.dslScaleX || (op.unscaledWidth > 1 ? (dw / op.unscaledWidth) : 1));
          finalScale *= currentCanvasScale;

          if (op.imageSource) {
            try {
              const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const i = new Image();
                i.onload = () => resolve(i);
                i.onerror = reject;
                i.src = op.imageSource!;
              });
              ctx.save();
              ctx.globalAlpha = op.opacity ?? 1;
              ctx.translate(dx + dw / 2, dy + dh / 2);
              if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
              ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
              ctx.restore();
            } catch (e) { console.warn("Path image load failed in review:", e); }
          } else {
            ctx.save();
            ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
            ctx.globalAlpha = op.opacity ?? 1;
            
            ctx.translate(dx + dw / 2, dy + dh / 2);
            const rot = op.rotation || op.angle || 0;
            if (rot) ctx.rotate((rot * Math.PI) / 180);
            
            // 배율 계산: 리뷰 캔버스는 이미 1080px 기준이므로 dslScaleX만 적용
            const finalPathScale = op.dslScaleX || 1;
            ctx.scale(finalPathScale, finalPathScale);
            ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
            
            const p = new Path2D(op.path);
            ctx.strokeStyle = op.stroke || "#000000";
            // 선 굵기 보정: 컨텍스트 배율을 고려하여 원래의 굵기 유지
            ctx.lineWidth = op.strokeWidth / (op.dslScaleX || 1);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            
            ctx.stroke(p);
            ctx.restore();
          }
        }
      };
      drawAllPaths();
    }
  }, [selectedFrameType, pendingShot]);

  if (!selectedFrameType || !pendingShot) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/90 z-[80] flex flex-col items-center justify-center p-6 backdrop-blur-md"
      >
        <div className="flex-1 w-full flex items-center justify-center py-10">
          <div
            className="relative shadow-2xl overflow-hidden flex items-center justify-center rounded-lg"
            style={{
              containerType: "inline-size",
              aspectRatio: (() => {
                if (selectedFrameType.canvasSize) return `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`;
                return selectedFrameType.ratio ? `1 / ${selectedFrameType.ratio}` : "1 / 1.4";
              })(),
              width: (() => {
                const r = selectedFrameType.canvasSize
                  ? selectedFrameType.canvasSize.width / selectedFrameType.canvasSize.height
                  : (1 / (selectedFrameType.ratio || 1.4));
                const screenR = window.innerWidth / window.innerHeight;
                return r < screenR ? "auto" : "100%";
              })(),
              height: (() => {
                const r = selectedFrameType.canvasSize
                  ? selectedFrameType.canvasSize.width / selectedFrameType.canvasSize.height
                  : (1 / (selectedFrameType.ratio || 1.4));
                const screenR = window.innerWidth / window.innerHeight;
                return r > screenR ? "auto" : "100%";
              })(),
              maxWidth: "95vw",
              maxHeight: "70vh",
              backgroundColor: frameData?.backgroundColor || "#FFFFFF",
              ...(frameData?.backgroundImage
                ? {
                  backgroundImage: `url("${frameData.backgroundImage}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
                : {}),
            }}
          >
            {/* 통합 렌더링 엔진: operations 배열 순서대로 렌더링 (Z-Order 보장) */}
            {selectedFrameType?.operations?.map((op: any, opIdx: number) => {
              const canvasSize = selectedFrameType.canvasSize || { width: 1080, height: 1920 };
              const zIdx = opIdx + 1;

              // [A] 사진 슬롯 (이미 찍은 사진 + 방금 찍은 사진)
              if (op.op === "takeCamera") {
                const slotIdx = op.slot ?? 0;
                const hasShot = shots.length > slotIdx;
                const isCurrentPending = shots.length === slotIdx;
                const shotSrc = isCurrentPending ? pendingShot : hasShot ? shots[slotIdx] : null;

                return (
                  <div
                    key={`slot-${slotIdx}`}
                    className={`absolute overflow-hidden ${isNukkiMode ? "bg-transparent" : "bg-[#2A2A2A]"}`}
                    style={{
                      zIndex: zIdx,
                      left: `${(op.x / canvasSize.width) * 100}%`,
                      top: `${(op.y / canvasSize.height) * 100}%`,
                      width: `${(op.width / canvasSize.width) * 100}%`,
                      height: `${(op.height / canvasSize.height) * 100}%`,
                      transform: `rotate(${op.angle || op.rotation || 0}deg)`,
                      borderRadius: op.borderRadius ? `${op.borderRadius}px` : "0px",
                    }}
                  >
                    {shotSrc && (
                      <img
                        src={shotSrc}
                        className="w-full h-full object-cover"
                        alt="shot"
                      />
                    )}
                  </div>
                );
              }

              // [B] 이미지 (스티커 / 오버레이)
              if (op.op === "drawImage") {
                const src = op.source || op.image_url;
                if (!src) return null;
                return (
                  <img
                    key={`img-${opIdx}`}
                    src={src}
                    className="absolute pointer-events-none"
                    style={{
                      zIndex: zIdx,
                      left: `${(op.x / canvasSize.width) * 100}%`,
                      top: `${(op.y / canvasSize.height) * 100}%`,
                      width: `${(op.width / canvasSize.width) * 100}%`,
                      height: `${(op.height / canvasSize.height) * 100}%`,
                      transform: `rotate(${op.angle || op.rotation || 0}deg)`,
                      opacity: op.opacity ?? 1,
                      objectFit: "contain", // 스티커 찌그러짐 방지
                    }}
                  />
                );
              }

              // [C] 텍스트
              if (op.op === "drawText") {
                return (
                  <div
                    key={`text-${opIdx}`}
                    className="absolute pointer-events-none overflow-hidden"
                    style={{
                      zIndex: zIdx,
                      left: `${(op.x / canvasSize.width) * 100}%`,
                      top: `${(op.y / canvasSize.height) * 100}%`,
                      width: `${(op.width / canvasSize.width) * 100}%`,
                      height: `${(op.height / canvasSize.height) * 100}%`,
                      fontSize: `${(op.fontSize / canvasSize.width) * 100}cqw`,
                      color: op.color,
                      fontFamily: op.fontFamily || "inherit",
                      fontWeight: op.weight || "normal",
                      textAlign: (op.align as any) || "center",
                      transform: `rotate(${op.rotation || op.angle || 0}deg)`,
                      transformOrigin: "center",
                      opacity: op.opacity ?? 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: op.align === "left" ? "flex-start" : op.align === "right" ? "flex-end" : "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {op.text}
                  </div>
                );
              }

              return null;
            })}

            {/* pathCanvas: drawPath 전용 — 항상 최상단 고정 (z-50) */}
            <canvas
               ref={pathCanvasRef}
               className="absolute inset-0 w-full h-full pointer-events-none"
               style={{ zIndex: 100, width: "100%", height: "100%" }}
            />
          </div>
        </div>

        <div className="w-full grid grid-cols-2 gap-4 pb-10">
          <Button
            onClick={retakeShot}
            variant="outline"
            className="bg-white/10 text-white border-white/20 rounded-2xl py-8 font-bold text-lg"
          >
            다시 찍기
          </Button>
          <Button
            onClick={confirmShot}
            className="cotton-gradient text-raccoon-dark rounded-2xl py-8 font-bold text-lg shadow-xl"
          >
            다음으로
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
