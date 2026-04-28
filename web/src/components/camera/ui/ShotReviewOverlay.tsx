import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { FrameType, FrameData } from "../types";

interface ShotReviewOverlayProps {
  pendingShot: string | null;
  selectedFrameType: FrameType | null;
  frameData: FrameData | null;
  shots: string[];
  isFrameLandscape: boolean;
  frameOverlay: string | null;
  confirmShot: () => void;
  retakeShot: () => void;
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
            className="relative shadow-2xl overflow-hidden max-w-full max-h-[65vh] rounded-lg"
            style={{
              aspectRatio: `1 / ${selectedFrameType.ratio || 1}`,
              width: isFrameLandscape ? "100%" : "auto",
              height: isFrameLandscape ? "auto" : "100%",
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
              {selectedFrameType.slotData ? (
                selectedFrameType.slotData.map((slot: any, i: number) => {
                  const currentSlotIndex = shots.length;
                  const shotIndexForSlot = i;

                  const left =
                    (slot.left / (selectedFrameType.canvasSize?.width || 1080)) * 100;
                  const top =
                    (slot.top / (selectedFrameType.canvasSize?.height || 1080)) * 100;
                  const width =
                    (slot.width / (selectedFrameType.canvasSize?.width || 1080)) * 100;
                  const height =
                    (slot.height / (selectedFrameType.canvasSize?.height || 1080)) *
                    100;

                  return (
                    <div
                      key={i}
                      className="absolute overflow-hidden"
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        width: `${width}%`,
                        height: `${height}%`,
                        transform: `translate(-50%, -50%) rotate(${slot.angle || 0}deg)`,
                        borderRadius:
                          slot.rx > 4 || slot.rx > slot.width / 4
                            ? "9999px"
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
                })
              ) : (
                <div className="absolute inset-0">
                  {Array.from({
                    length: Math.max(1, selectedFrameType.slots),
                  }).map((_, i) => {
                    const totalSlots = Math.max(1, selectedFrameType.slots);
                    const shotIndexForSlot = i;

                    const px = selectedFrameType.paddingX ?? 0.06;
                    const py = selectedFrameType.paddingY ?? 0.06;
                    const gap = selectedFrameType.gap ?? 0.06;
                    const footer = selectedFrameType.footer ?? 0.15;
                    const slotHeight =
                      (1 - py - footer - (totalSlots - 1) * gap) / totalSlots;

                    const left = 50;
                    const top =
                      (py + i * (slotHeight + gap) + slotHeight / 2) * 100;
                    const width = (1 - 2 * px) * 100;
                    const height = slotHeight * 100;

                    return (
                      <div
                        key={i}
                        className="absolute overflow-hidden"
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${width}%`,
                          height: `${height}%`,
                          transform: "translate(-50%, -50%)",
                          borderRadius:
                            selectedFrameType.category === "polaroid" ||
                            selectedFrameType.category === "none"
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
                        {shots.length === i && pendingShot && (
                          <img
                            src={pendingShot}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Background Frame Review on top of shots */}
            {frameOverlay && (
              <img
                src={frameOverlay}
                alt="frame"
                className="absolute inset-0 w-full h-full z-20 pointer-events-none"
              />
            )}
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
