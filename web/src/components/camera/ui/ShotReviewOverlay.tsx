import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { FrameType, FrameData } from "../types";
import { DrawPathLayer } from "../DrawPathLayer";
import { DrawTextOpLayer } from "./DrawTextOpLayer";
import { DrawImageOpLayer } from "./DrawImageOpLayer";
import { getFrameCanvasSize, getFrameContainerStyle } from "../utils/frameLayoutUtils";

interface ShotReviewOverlayProps {
  pendingShot: string | null;
  selectedFrameType: FrameType | null;
  frameData: FrameData | null;
  shots: string[];
  /** 촬영 화면과 동일한 프레임 max 크기 분기 */
  isLandscapeUI: boolean;
  confirmShot: () => void;
  retakeShot: () => void;
  isNukkiMode?: boolean;
}

export function ShotReviewOverlay({
  pendingShot,
  selectedFrameType,
  frameData,
  shots,
  isLandscapeUI,
  confirmShot,
  retakeShot,
  isNukkiMode,
}: ShotReviewOverlayProps) {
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
              ...getFrameContainerStyle(selectedFrameType, {
                isLandscapeUI,
                maxWidthPortrait: "95vw",
                maxHeightPortrait: "70vh",
                maxWidthLandscape: "70vh",
                maxHeightLandscape: "70vh",
              }),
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
              const canvasSize = getFrameCanvasSize(selectedFrameType);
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
                      transformOrigin: "center",
                      borderRadius: op.shape === "circle" || op.borderRadius === 9999 ? "50%" : (op.borderRadius ? `${op.borderRadius}px` : "0px"),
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
                return (
                  <DrawImageOpLayer
                    key={`img-${opIdx}`}
                    op={op}
                    canvasSize={canvasSize}
                    zIndex={zIdx}
                  />
                );
              }

              // [C] 텍스트
              if (op.op === "drawText") {
                return (
                  <DrawTextOpLayer
                    key={`text-${opIdx}`}
                    op={op}
                    canvasSize={canvasSize}
                    zIndex={zIdx}
                  />
                );
              }

              if (op.op === "drawPath") {
                return (
                  <DrawPathLayer
                    key={`path-${op.id ?? opIdx}`}
                    op={op}
                    canvasSize={canvasSize}
                    zIndex={zIdx}
                  />
                );
              }

              return null;
            })}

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
