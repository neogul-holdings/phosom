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
  frameOverlay: string | null;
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
  frameOverlay,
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
      const drawAllPaths = async () => {
        for (const op of pathOps) {
          const dx = op.x;
          const dy = op.y;
          const dw = op.width;
          const dh = op.height;

          if (op.imageSource) {
            // 고해상도 비트맵 방식 (권장)
            const img = await new Promise<HTMLImageElement>((resolve) => {
              const i = new Image();
              i.onload = () => resolve(i);
              i.src = op.imageSource;
            });

            ctx.save();
            ctx.globalAlpha = op.opacity ?? 1;
            ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
            ctx.translate(dx + dw / 2, dy + dh / 2);
            if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
            
            // 샷 리뷰 오버레이는 이미 1080px 기준이므로 dslScaleX를 그대로 사용
            const extra = (op.strokeWidth || 0) * (op.dslScaleX || 1);
            ctx.drawImage(img, -(dw + extra) / 2, -(dh + extra) / 2, dw + extra, dh + extra);
            ctx.restore();
          } else {
            // 벡터 방식 하위 호환
            ctx.save();
            ctx.globalAlpha = op.opacity ?? 1;
            ctx.translate(dx + dw / 2, dy + dh / 2);
            if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
            
            // unscaledWidth가 없거나 비정상적일 경우를 대비해 안전장치 추가
            const defaultRatio = 1080 / 400;
            let finalScaleX = op.dslScaleX || (dw / (op.unscaledWidth > 1 ? op.unscaledWidth : 1));
            let finalScaleY = op.dslScaleY || (dh / (op.unscaledHeight > 1 ? op.unscaledHeight : 1));

            // 배율 폭주 방지 (15배 이상이면 기본 배율 사용)
            if (finalScaleX > 15 || isNaN(finalScaleX)) finalScaleX = defaultRatio;
            if (finalScaleY > 15 || isNaN(finalScaleY)) finalScaleY = defaultRatio;
            
            ctx.scale(finalScaleX, finalScaleY);
            ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
            
            const p = new Path2D(op.path);
            ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
            ctx.fillStyle = "transparent";
            ctx.strokeStyle = op.stroke || "#000000";
            ctx.lineWidth = op.strokeWidth;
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
            {/* Show current shot in its correct slot */}
            <div className="absolute inset-0 z-10 overflow-hidden rounded-lg">
              {Array.from({
                length:
                  selectedFrameType.slotData && selectedFrameType.slotData.length > 0
                    ? selectedFrameType.slotData.length
                    : Math.max(1, selectedFrameType.slots),
              }).map((_, i) => {
                const slotRect = getSlotRect(selectedFrameType, i);
                if (!slotRect) return null;

                const totalW = selectedFrameType.canvasSize?.width || 1080;
                const totalH =
                  selectedFrameType.canvasSize?.height ||
                  Math.round(1080 * (selectedFrameType.ratio || 1.4));

                const left = (slotRect.centerX / totalW) * 100;
                const top = (slotRect.centerY / totalH) * 100;
                const width = (slotRect.width / totalW) * 100;
                const height = (slotRect.height / totalH) * 100;

                const currentSlotIndex = shots.length;
                const shotIndexForSlot = i;

                return (
                  <div
                    key={i}
                    className="absolute overflow-hidden"
                    style={{
                      left: `${left}%`,
                      top: `${top}%`,
                      width: `${width}%`,
                      height: `${height}%`,
                      transform: `translate(-50%, -50%) rotate(${slotRect.angle || 0}deg)`,
                      borderRadius:
                        slotRect.rx > 4 || slotRect.rx > slotRect.width / 4
                          ? "9999px"
                          : selectedFrameType.category === "none" ||
                            selectedFrameType.id?.includes("none")
                            ? "0"
                            : "4px",
                    }}
                  >
                    {shots[shotIndexForSlot] && (
                      <img
                        src={shots[shotIndexForSlot]}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {currentSlotIndex === i && pendingShot && (
                      <img
                        src={pendingShot}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Background Frame Review on top of shots */}
            {frameOverlay && (
              <img
                src={frameOverlay}
                alt="frame"
                className={`absolute inset-0 w-full h-full pointer-events-none ${isNukkiMode || selectedFrameType.category === "none" || selectedFrameType.id?.includes("none")
                    ? "z-0"
                    : "z-20"
                  }`}
              />
            )}

            {/* DSL 스티커 렌더링 추가 */}
            {selectedFrameType?.operations?.filter((op: any) => op.op === "drawImage").map((op: any, i: number) => {
              const canvasSize = selectedFrameType.canvasSize || { width: 1080, height: 1920 };
              return (
                <img
                  key={`sticker-${i}`}
                  src={op.source || op.image_url}
                  className="absolute z-40 pointer-events-none"
                  style={{
                    left: `${(op.x / canvasSize.width) * 100}%`,
                    top: `${(op.y / canvasSize.height) * 100}%`,
                    width: `${(op.width / canvasSize.width) * 100}%`,
                    height: `${(op.height / canvasSize.height) * 100}%`,
                    transform: `rotate(${op.angle || op.rotation || 0}deg)`,
                  }}
                />
              );
            })}

            {selectedFrameType?.operations?.filter((op: any) => op.op === "drawText").map((op: any, i: number) => {
              const canvasSize = selectedFrameType.canvasSize || { width: 1080, height: 1920 };
              return (
                <div
                  key={`text-${i}`}
                  className="absolute z-40 pointer-events-none"
                  style={{
                    left: `${(op.x / canvasSize.width) * 100}%`,
                    top: `${(op.y / canvasSize.height) * 100}%`,
                    width: `${(op.width / canvasSize.width) * 100}%`,
                    height: `${(op.height / canvasSize.height) * 100}%`,
                    fontSize: `${(op.fontSize / canvasSize.width) * 100}cqw`,
                    color: op.color,
                    fontFamily: op.fontFamily || "inherit",
                    fontWeight: op.weight || "normal",
                    textAlign: op.align as any || "center",
                    transform: `rotate(${op.rotation || 0}deg)`,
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
            })}

            <canvas 
               ref={pathCanvasRef}
               className="absolute inset-0 w-full h-full z-30 pointer-events-none"
               style={{ width: "100%", height: "100%" }}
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
