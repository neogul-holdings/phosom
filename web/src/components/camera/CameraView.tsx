import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { FRAME_TYPES, SCENES } from "./constants";
import { useCamera } from "./hooks/useCamera";
import { useCapture } from "./hooks/useCapture";
import { useSegmentation } from "./hooks/useSegmentation";

import { TopControls } from "./ui/TopControls";
import { CaptureButtonControls } from "./ui/CaptureButtonControls";
import { FrameSelectorOverlay } from "./ui/FrameSelectorOverlay";
import { ShotReviewOverlay } from "./ui/ShotReviewOverlay";
import { FinalResultOverlay } from "./ui/FinalResultOverlay";
import { NukkiPreview } from "./ui/NukkiPreview";
import { SlotVideo } from "./ui/SlotVideo";

export default function CameraView({
  onBack,
  onComplete,
  frameData,
}: {
  onBack: () => void;
  onComplete?: (shots: string[]) => void;
  frameData: {
    url: string;
    type: any;
    backgroundColor?: string;
    backgroundImage?: string;
  } | null;
}) {
  // 상태 관리
  const [selectedFrameType, setSelectedFrameType] = useState<any>(null);
  const [isSelectingFrame, setIsSelectingFrame] = useState(false);
  const [selectorStep, setSelectorStep] = useState<"main" | "polaroid" | "none">("main");
  const [frameOverlay, setFrameOverlay] = useState<string | null>(null);
  const [isNukkiMode, setIsNukkiMode] = useState(false);
  const [selectedScene, setSelectedScene] = useState<any>(null);

  // DOM Refs
  const sourceVideoRef = useRef<HTMLVideoElement>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameContainerRef = useRef<HTMLDivElement>(null);
  const personCanvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Data Refs
  const sceneImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const customBgRef = useRef<HTMLImageElement | null>(null);

  // 커스텀 훅 사용
  const {
    stream,
    cameraFacing,
    cameraError,
    startCamera,
    stopCamera,
    toggleCamera,
    needsLandscape,
    isFrameLandscape,
  } = useCamera({ selectedFrameType });

  // 화면 방향 감지
  const [deviceOrientation, setDeviceOrientation] = useState<"portrait" | "landscape">("portrait");
  useEffect(() => {
    const update = () => {
      setDeviceOrientation(
        window.innerWidth > window.innerHeight ? "landscape" : "portrait",
      );
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const isLandscapeUI = isFrameLandscape && deviceOrientation === "landscape";

  // 활성 슬롯 계산 로직
  const {
    shots,
    pendingShot,
    countdown,
    isCapturing,
    showFlash,
    showResult,
    isSaved,
    handleCaptureClick,
    confirmShot,
    retakeShot,
    resetCapture,
    setIsSaved,
  } = useCapture({
    selectedFrameType,
    frameData,
    cameraFacing,
    isNukkiMode,
    segmentationReady: true, // will be updated
    virtualCanvasRef,
    sourceVideoRef,
    activeSlot: null, // will be updated below
  });

  const activeSlot = useMemo(() => {
    if (!selectedFrameType) return null;
    const hasSlotData = selectedFrameType.slotData && selectedFrameType.slotData.length > 0;
    const totalSlots = hasSlotData ? selectedFrameType.slotData.length : Math.max(1, selectedFrameType.slots);
    const index = shots.length;

    if (index >= totalSlots) return null;

    if (hasSlotData) return selectedFrameType.slotData[index];

    const slots = Math.max(1, selectedFrameType.slots);
    const px = selectedFrameType.paddingX ?? 0;
    const py = selectedFrameType.paddingY ?? 0;
    const gap = selectedFrameType.gap ?? 0;
    const footer = selectedFrameType.footer ?? 0;

    const slotHeight = (1 - py - footer - (slots - 1) * gap) / slots;
    const slotWidth = 1 - 2 * px;

    return {
      left: 0.5,
      top: py + index * (slotHeight + gap) + slotHeight / 2,
      width: slotWidth,
      height: slotHeight,
      isDefault: true,
    };
  }, [selectedFrameType, shots.length]);

  // 프레임 데이터 연동 (PRESET_DSL 파싱 포함)
  useEffect(() => {
    if (frameData) {
      setFrameOverlay(frameData.url); // ERD의 image_url
      
      const customType = { ...frameData.type }; // ERD의 recipe_json
      
      // PRESET_DSL 규격인 경우 (operations 배열이 존재함)
      if (customType.operations) {
        const canvasOp = customType.operations.find((op: any) => op.op === "createCanvas");
        const cameraOps = customType.operations
          .filter((op: any) => op.op === "takeCamera")
          .sort((a: any, b: any) => a.slot - b.slot);
          
        customType.canvasSize = canvasOp 
          ? { width: canvasOp.width, height: canvasOp.height } 
          : { width: 1080, height: 1920 };
          
        customType.slots = cameraOps.length;
        
        // DSL의 x, y는 좌상단(Top-Left)이므로, 기존 로직에 맞게 중심점(Center)으로 변환
        customType.slotData = cameraOps.map((op: any) => ({
          left: op.x + op.width / 2,
          top: op.y + op.height / 2,
          width: op.width,
          height: op.height,
          angle: op.rotation || 0,
          rx: 0 // 기본 직사각형
        }));
      } 
      // 기존 자체 포맷 하위 호환
      else if (customType.slotData) {
        customType.slots = customType.slotData.length;
      } else {
        customType.slots = customType.slots || 1;
      }
      
      setSelectedFrameType(customType);
    } else {
      setIsSelectingFrame(true);
    }
  }, [frameData]);

  // 커스텀 배경 이미지 로드
  useEffect(() => {
    const src = frameData?.backgroundImage ?? null;
    if (src) {
      const img = new Image();
      if (!src.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.src = src;
      customBgRef.current = img;
    } else {
      customBgRef.current = null;
    }
  }, [frameData?.backgroundImage]);

  // sourceVideo에 카메라 stream 연결 (누끼 처리를 위해 필수)
  useEffect(() => {
    if (sourceVideoRef.current && stream) {
      if (sourceVideoRef.current.srcObject !== stream) {
        sourceVideoRef.current.srcObject = stream;
        sourceVideoRef.current.play().catch((e) => {
          if (e.name !== "AbortError") console.warn("Source video play error:", e);
        });
      }
    }
  }, [stream]);

  // 오버레이 및 씬 로드
  useEffect(() => {
    if (frameOverlay) {
      const img = new Image();
      if (!frameOverlay.startsWith("data:")) img.crossOrigin = "anonymous";
      img.src = frameOverlay;
      sceneImagesRef.current["custom-frame"] = img;
    }
  }, [frameOverlay]);

  useEffect(() => {
    SCENES.forEach((scene) => {
      if (!scene.url) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = () => { delete sceneImagesRef.current[scene.id]; };
      img.src = scene.url;
      sceneImagesRef.current[scene.id] = img;
    });
  }, []);

  useEffect(() => {
    if (frameOverlay && isNukkiMode) {
      if (!selectedScene || selectedScene.id !== "custom-frame") {
        setSelectedScene({ id: "custom-frame", name: "내가 만든 프레임", url: frameOverlay });
      }
    } else if (isNukkiMode && !frameOverlay) {
      if (!selectedScene) {
        setSelectedScene(SCENES.find((s) => s.id === "bokeh") || SCENES[0]);
      }
    }
  }, [frameOverlay, isNukkiMode, selectedScene]);

  // 누끼 및 일반 카메라 프레임 그리기
  const drawFrame = useCallback(
    (results?: any) => {
      const canvas = virtualCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 캔버스를 카메라 원본 해상도(보통 640x480)로 고정
      const targetW = sourceVideoRef.current?.videoWidth || 640;
      const targetH = sourceVideoRef.current?.videoHeight || 480;

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.clearRect(0, 0, targetW, targetH);

      if (results && results.segmentationMask && results.image) {
        // 비디오를 먼저 그리고, 마스크를 덮어씌워 사람만 남김 (destination-in)
        ctx.drawImage(results.image, 0, 0, targetW, targetH);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(results.segmentationMask, 0, 0, targetW, targetH);
      }
      ctx.restore();
    },
    [],
  );

  // 누끼 훅 연결
  const { isModelLoading, segmentationReady } = useSegmentation({
    isNukkiMode,
    sourceVideoRef,
    onResults: drawFrame,
  });

  // 최종 결과 그리기 로직 (useEffect 내에서 실행)
  useEffect(() => {
    if (showResult && resultCanvasRef.current && shots.length > 0 && selectedFrameType) {
      const canvas = resultCanvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const drawResult = async () => {
        const actualRatio = selectedFrameType.canvasSize
          ? selectedFrameType.canvasSize.height / selectedFrameType.canvasSize.width
          : selectedFrameType.ratio || 1.4;

        let outputWidth = 1200;
        let outputHeight = Math.round(outputWidth * actualRatio);

        canvas.width = outputWidth;
        canvas.height = outputHeight;

        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        ctx.clearRect(0, 0, outputWidth, outputHeight);
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        const bgImageSrc = frameData?.backgroundImage ?? null;
        if (bgImageSrc) {
          const bgImg =
            customBgRef.current?.complete && customBgRef.current.naturalWidth > 0
              ? customBgRef.current
              : await new Promise<HTMLImageElement>((resolve) => {
                  const img = new Image();
                  if (bgImageSrc && !bgImageSrc.startsWith("data:")) img.crossOrigin = "anonymous";
                  img.onload = () => resolve(img);
                  img.src = bgImageSrc;
                });
          if (bgImg.naturalWidth > 0) {
            const bgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
            const canvasRatio = outputWidth / outputHeight;
            let dw, dh, dx, dy;
            if (bgRatio > canvasRatio) {
              dh = outputHeight;
              dw = outputHeight * bgRatio;
              dx = (outputWidth - dw) / 2;
              dy = 0;
            } else {
              dw = outputWidth;
              dh = outputWidth / bgRatio;
              dx = 0;
              dy = (outputHeight - dh) / 2;
            }
            ctx.drawImage(bgImg, dx, dy, dw, dh);
          }
        }

        const isCustom = !!selectedFrameType.slotData;
        const totalSlots = isCustom ? selectedFrameType.slotData.length : Math.max(1, selectedFrameType.slots);

        for (let i = 0; i < totalSlots; i++) {
          const shotDataURL = shots[i];
          if (!shotDataURL) continue;

          const img = new Image();
          img.src = shotDataURL;
          await new Promise((resolve) => (img.onload = resolve));

          if (isCustom && selectedFrameType.slotData?.[i] && selectedFrameType.canvasSize) {
            const slot = selectedFrameType.slotData[i];
            const scaleX = outputWidth / selectedFrameType.canvasSize.width;
            const scaleY = outputHeight / selectedFrameType.canvasSize.height;

            ctx.save();
            ctx.translate(slot.left * scaleX, slot.top * scaleY);
            ctx.rotate(((slot.angle || 0) * Math.PI) / 180);

            const w = slot.width * scaleX;
            const h = slot.height * scaleY;
            const x = -w / 2;
            const y = -h / 2;

            ctx.beginPath();
            if (slot.rx > 0) {
              const r = Math.min(slot.rx * scaleX, w / 2, h / 2);
              if (ctx.roundRect) {
                ctx.roundRect(x, y, w, h, r);
              } else {
                ctx.moveTo(x + r, y);
                ctx.arcTo(x + w, y, x + w, y + h, r);
                ctx.arcTo(x + w, y + h, x, y + h, r);
                ctx.arcTo(x, y + h, x, y, r);
                ctx.arcTo(x, y, x + w, y, r);
                ctx.closePath();
              }
            } else {
              ctx.rect(x, y, w, h);
            }
            ctx.clip();

            const imgRatio = img.width / img.height;
            const slotRatio = w / h;
            let sx, sy, sw, sh;
            if (imgRatio > slotRatio) {
              sh = img.height;
              sw = img.height * slotRatio;
              sx = (img.width - sw) / 2;
              sy = 0;
            } else {
              sw = img.width;
              sh = img.width / slotRatio;
              sx = 0;
              sy = (img.height - sh) / 2;
            }

            ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
            ctx.restore();
          } else if (!isCustom) {
            const slots = Math.max(1, selectedFrameType.slots);
            const px = selectedFrameType.paddingX ?? 0.06;
            const py = selectedFrameType.paddingY ?? 0.06;
            const gap = selectedFrameType.gap ?? 0.06;
            const footer = selectedFrameType.footer ?? 0.15;

            const slotWidth = outputWidth * (1 - 2 * px);
            const slotHeight = (outputHeight * (1 - py - footer - (slots - 1) * gap)) / slots;

            const imgRatio = img.width / img.height;
            const slotRatio = slotWidth / slotHeight;
            let sx, sy, sw, sh;
            if (imgRatio > slotRatio) {
              sh = img.height;
              sw = img.height * slotRatio;
              sx = (img.width - sw) / 2;
              sy = 0;
            } else {
              sw = img.width;
              sh = img.width / slotRatio;
              sx = 0;
              sy = (img.height - sh) / 2;
            }

            ctx.drawImage(
              img,
              sx, sy, sw, sh,
              outputWidth * px,
              outputHeight * (py + i * (slotHeight / outputHeight + gap)),
              slotWidth,
              slotHeight,
            );
          }
        }

        if (frameOverlay) {
          const frameImg = new Image();
          if (frameOverlay && !frameOverlay.startsWith("data:")) {
            frameImg.crossOrigin = "anonymous";
          }
          frameImg.src = frameOverlay;
          await new Promise((resolve) => (frameImg.onload = resolve));
          ctx.drawImage(frameImg, 0, 0, outputWidth, outputHeight);
        } else if (!isCustom && !selectedFrameType.id.startsWith("none")) {
          ctx.strokeStyle = "#E5E5E5";
          ctx.lineWidth = 2;
          const slots = Math.max(1, selectedFrameType.slots);
          const px = selectedFrameType.paddingX ?? 0.06;
          const py = selectedFrameType.paddingY ?? 0.06;
          const gap = selectedFrameType.gap ?? 0.06;
          const footer = selectedFrameType.footer ?? 0.15;

          const slotWidth = outputWidth * (1 - 2 * px);
          const slotHeight = (outputHeight * (1 - py - footer - (slots - 1) * gap)) / slots;

          for (let i = 0; i < selectedFrameType.slots; i++) {
            ctx.strokeRect(
              outputWidth * px,
              outputHeight * (py + i * (slotHeight / outputHeight + gap)),
              slotWidth,
              slotHeight,
            );
          }
        }
      };
      drawResult();
    }
  }, [showResult, shots, frameOverlay, selectedFrameType, frameData?.backgroundImage]);

  return (
    <div
      className={cn(
        "flex flex-col bg-black relative overflow-hidden",
        isLandscapeUI ? "fixed inset-0 z-[9999]" : "h-full",
      )}
    >
      <canvas
        ref={virtualCanvasRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "640px",
          height: "480px",
          opacity: 0,
          pointerEvents: "none",
          zIndex: -110,
        }}
      />
      <video
        ref={sourceVideoRef}
        autoPlay
        playsInline
        muted
        width={640}
        height={480}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "640px",
          height: "480px",
          opacity: 0,
          pointerEvents: "none",
          zIndex: -100,
        }}
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).play().catch(console.error);
        }}
      />

      <AnimatePresence>
        {showFlash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-white z-[100] pointer-events-none"
          />
        )}
      </AnimatePresence>

      <TopControls
        onBack={onBack}
        isNukkiMode={isNukkiMode}
        setIsNukkiMode={setIsNukkiMode}
        toggleCamera={toggleCamera}
      />

      {isNukkiMode && !frameOverlay && (
        <div className="absolute top-24 left-0 right-0 z-50 pointer-events-none flex flex-col gap-4 px-6">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-black/40 backdrop-blur-xl rounded-2xl p-3 border border-white/10 flex gap-3 overflow-x-auto scrollbar-hide pointer-events-auto shadow-2xl"
          >
            {SCENES.map((scene) => (
              <button
                key={scene.id}
                onClick={() => setSelectedScene(scene)}
                className={cn(
                  "flex-shrink-0 w-24 h-16 rounded-xl border-2 transition-all relative overflow-hidden group bg-white/5",
                  selectedScene?.id === scene.id
                    ? "border-cotton-pink scale-105"
                    : "border-white/20 opacity-60 hover:opacity-100",
                )}
              >
                {scene.url ? (
                  <img
                    src={scene.url}
                    className="w-full h-full object-cover"
                    alt={scene.name}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-800 text-white text-xs">
                    {scene.name}
                  </div>
                )}
              </button>
            ))}
          </motion.div>
        </div>
      )}

      {/* Camera Preview Area */}
      <div className="absolute inset-0 z-0 bg-raccoon-dark flex items-center justify-center overflow-hidden">
        {!stream && !cameraError && (
          <div className="flex flex-col items-center gap-4 animate-pulse">
            <div className="w-16 h-16 rounded-full border-4 border-t-cotton-pink border-white/20 animate-spin" />
            <p className="text-white/60 font-bold">카메라를 불러오는 중...</p>
          </div>
        )}

        {stream && !selectedFrameType && (
          <div className="absolute inset-0 z-0 bg-raccoon-dark flex items-center justify-center overflow-hidden">
            {isNukkiMode ? (
              <div className="w-full h-full">
                <NukkiPreview virtualCanvasRef={virtualCanvasRef} isFull={true} />
              </div>
            ) : (
              <video
                ref={(el) => {
                  if (el && stream) {
                    if (el.srcObject !== stream) el.srcObject = stream;
                    el.play().catch((e) => {
                      if (e.name !== "AbortError") console.error("Background video play error:", e);
                    });
                  }
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                style={{
                  transform: cameraFacing === "user" ? "scaleX(-1)" : "none",
                  filter: "brightness(1.1) contrast(1.05)",
                }}
              />
            )}
          </div>
        )}

        {isModelLoading && (
          <div className="flex flex-col items-center gap-4 animate-pulse z-[60] bg-black/60 p-8 rounded-[2.5rem] backdrop-blur-md pointer-events-none border border-white/10">
            <div className="w-12 h-12 rounded-full border-4 border-t-[#E55737] border-white/10 animate-spin" />
            <p className="text-white font-black text-lg">AI가 배경을 지우는 중...</p>
          </div>
        )}

        {cameraError && (
          <div className="p-8 text-center space-y-4 max-w-xs z-50">
            <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Camera className="text-white/40" size={40} />
            </div>
            <p className="text-white font-medium">{cameraError}</p>
            <Button
              onClick={() => startCamera()}
              className="cotton-gradient text-raccoon-dark font-bold rounded-xl w-full"
            >
              다시 시도
            </Button>
          </div>
        )}
      </div>

      {/* Frame Rendering Overlay */}
      <AnimatePresence>
        {selectedFrameType && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center overflow-hidden"
          >
            <div
              ref={frameContainerRef}
              className={cn("relative shadow-2xl overflow-hidden max-w-full max-h-full")}
              style={{
                aspectRatio: selectedFrameType.canvasSize
                  ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`
                  : selectedFrameType.ratio
                    ? `1 / ${selectedFrameType.ratio}`
                    : "1 / 1.4",
                width: isFrameLandscape ? "100%" : "auto",
                height: isFrameLandscape ? "auto" : "100%",
                backgroundColor: frameData?.backgroundColor || "#FFFFFF",
              }}
            >
              {frameData?.backgroundImage && (
                <img
                  src={frameData.backgroundImage}
                  alt="background"
                  className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
                />
              )}

              <div className="absolute inset-0 z-10">
                {selectedFrameType.slotData && selectedFrameType.slotData.length > 0 ? (
                  selectedFrameType.slotData.map((slot: any, i: number) => {
                    const currentSlotIndex = shots.length;
                    const left = (slot.left / selectedFrameType.canvasSize.width) * 100;
                    const top = (slot.top / selectedFrameType.canvasSize.height) * 100;
                    const width = (slot.width / selectedFrameType.canvasSize.width) * 100;
                    const height = (slot.height / selectedFrameType.canvasSize.height) * 100;

                    return (
                      <motion.div
                        key={i}
                        animate={{
                          borderColor: currentSlotIndex === i ? "#E8603C" : "transparent",
                        }}
                        className="absolute border-2 transition-all duration-300 flex items-center justify-center overflow-hidden bg-black"
                        style={{
                          left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`,
                          transform: `translate(-50%, -50%) rotate(${slot.angle || 0}deg)`,
                          borderRadius: slot.rx > 0 ? (slot.rx > slot.width / 3 ? "9999px" : "12px") : "0",
                          zIndex: i,
                        }}
                      >
                        {shots[i] ? (
                          <img src={shots[i]} alt="shot" className="w-full h-full object-cover relative z-0" />
                        ) : currentSlotIndex === i && !cameraError && !!stream ? (
                          <div className="absolute inset-0 z-10 bg-transparent overflow-hidden">
                            <SlotVideo
                              stream={stream}
                              isMirror={cameraFacing === "user"}
                              isNukkiMode={isNukkiMode}
                              virtualCanvasRef={virtualCanvasRef}
                              slot={slot}
                              frameType={selectedFrameType}
                            />
                            <div className="absolute inset-0 border-4 border-cotton-pink animate-pulse pointer-events-none z-20 shadow-[inset_0_0_20px_rgba(232,96,60,0.3)]" />
                          </div>
                        ) : null}
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="absolute inset-0 z-10">
                    {Array.from({ length: Math.max(1, selectedFrameType.slots) }).map((_, i) => {
                      const totalSlots = Math.max(1, selectedFrameType.slots);
                      const currentSlotIndex = shots.length;
                      const px = selectedFrameType.paddingX ?? 0.06;
                      const py = selectedFrameType.paddingY ?? 0.06;
                      const gap = selectedFrameType.gap ?? 0.06;
                      const footer = selectedFrameType.footer ?? 0.15;
                      const slotHeight = (1 - py - footer - (totalSlots - 1) * gap) / totalSlots;

                      const left = 50;
                      const top = (py + i * (slotHeight + gap) + slotHeight / 2) * 100;
                      const width = (1 - 2 * px) * 100;
                      const height = slotHeight * 100;

                      return (
                        <motion.div
                          key={i}
                          animate={{
                            borderColor: currentSlotIndex === i ? "#E8603C" : "rgba(255,255,255,0.2)",
                          }}
                          className="absolute border-2 transition-all duration-500 flex items-center justify-center overflow-hidden bg-black"
                          style={{
                            left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`,
                            transform: "translate(-50%, -50%)",
                            borderRadius: selectedFrameType.category === "polaroid" || selectedFrameType.category === "none" ? "0" : "8px",
                            zIndex: currentSlotIndex === i ? 50 : i,
                          }}
                        >
                          {shots[i] ? (
                            <img src={shots[i]} alt="shot" className="w-full h-full object-cover relative z-0 opacity-100" />
                          ) : currentSlotIndex === i && !cameraError && !!stream ? (
                            <div className="absolute inset-0 z-10 bg-transparent overflow-hidden">
                              <SlotVideo
                                stream={stream}
                                isMirror={cameraFacing === "user"}
                                isNukkiMode={isNukkiMode}
                                virtualCanvasRef={virtualCanvasRef}
                                slot={{ left: 0.5, top: py + i * (slotHeight + gap) + slotHeight / 2, width: 1 - 2 * px, height: slotHeight, isDefault: true }}
                                frameType={selectedFrameType}
                              />
                              <div className="absolute inset-0 border-4 border-cotton-pink animate-pulse pointer-events-none z-20 shadow-[inset_0_0_20px_rgba(232,96,60,0.3)]" />
                            </div>
                          ) : null}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {frameOverlay && (
                <img
                  src={frameOverlay}
                  alt="frame"
                  className="absolute inset-0 w-full h-full object-fill z-20 pointer-events-none"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <CaptureButtonControls
        isLandscapeUI={isLandscapeUI}
        onBack={onBack}
        handleCaptureClick={handleCaptureClick}
        isDisabled={(selectedFrameType && shots.length >= (selectedFrameType.slots || 1))}
        countdown={countdown}
        needsLandscape={needsLandscape}
      />

      <FrameSelectorOverlay
        isSelectingFrame={isSelectingFrame}
        setIsSelectingFrame={setIsSelectingFrame}
        selectorStep={selectorStep}
        setSelectorStep={setSelectorStep}
        frameData={frameData}
        setSelectedFrameType={setSelectedFrameType}
        setFrameOverlay={setFrameOverlay}
      />

      <ShotReviewOverlay
        pendingShot={pendingShot}
        selectedFrameType={selectedFrameType}
        frameData={frameData}
        shots={shots}
        isFrameLandscape={isFrameLandscape}
        frameOverlay={frameOverlay}
        confirmShot={confirmShot}
        retakeShot={retakeShot}
      />

      <FinalResultOverlay
        showResult={showResult}
        isFrameLandscape={isFrameLandscape}
        selectedFrameType={selectedFrameType}
        resultCanvasRef={resultCanvasRef}
        isSaved={isSaved}
        onBack={onBack}
        resetCapture={resetCapture}
        setIsSaved={setIsSaved}
      />
    </div>
  );
}
