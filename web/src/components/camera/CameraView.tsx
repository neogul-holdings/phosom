import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { FRAME_TYPES, SCENES } from "./constants";
import { useCamera } from "./hooks/useCamera";
import { useCapture } from "./hooks/useCapture";
import { useSegmentation } from "./hooks/useSegmentation";
import { getSlotRect } from "./utils/slotUtils";

import { TopControls } from "./ui/TopControls";
import { CaptureButtonControls } from "./ui/CaptureButtonControls";
import { FrameSelectorOverlay } from "./ui/FrameSelectorOverlay";
import { ShotReviewOverlay } from "./ui/ShotReviewOverlay";
import { FinalResultOverlay } from "./ui/FinalResultOverlay";
import { NukkiPreview } from "./ui/NukkiPreview";
import { SlotVideo } from "./ui/SlotVideo";

interface CameraViewProps {
  frameData?: {
    id: number | null;
    url: string;
    type: any;
    backgroundColor?: string;
    backgroundImage?: string;
  } | null;
  onComplete?: (shots: string[]) => void;
  onBack: () => void;
  onGoToMyPage: () => void;
  initialShots?: string[];
  initialShowResult?: boolean;
  onStateChange?: (state: { shots: string[]; showResult: boolean }) => void;
}

export default function CameraView({
  frameData: initialFrameData,
  onComplete,
  onBack,
  onGoToMyPage,
  initialShots = [],
  initialShowResult = false,
  onStateChange,
}: CameraViewProps) {
  // 상태 관리
  const [frameData, setFrameData] = useState(initialFrameData ?? null);
  const [selectedFrameType, setSelectedFrameType] = useState<any>(null);
  const [frameOverlay, setFrameOverlay] = useState<string | null>(null);
  const [isNukkiMode, setIsNukkiMode] = useState(false);
  const [isComposing, setIsComposing] = useState(false);

  // DOM Refs
  const sourceVideoRef = useRef<HTMLVideoElement>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameContainerRef = useRef<HTMLDivElement>(null);
  const pathCanvasRef = useRef<HTMLCanvasElement>(null);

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

  const isLandscapeUI = deviceOrientation === "landscape";

  // 거울 모드 상태 일원화
  const [timer, setTimer] = useState<number>(0); // 0(Off), 2, 5, 10 (초)
  const isMirror = cameraFacing === "user";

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
    isMirror,
    isNukkiMode,
    segmentationReady: true,
    virtualCanvasRef,
    sourceVideoRef,
    timerDuration: timer,
    initialShots,
    initialShowResult,
  });
 
  useEffect(() => {
    onStateChange?.({ shots, showResult });
  }, [shots, showResult, onStateChange]);

  // 프레임 데이터 연동 (PRESET_DSL 파싱 포함)
  useEffect(() => {
    if (frameData) {
      if (!frameData.type?.operations) {
        setFrameOverlay(frameData.url);
      }

      let customType = frameData.type;
      if (typeof customType === "string") {
        try {
          customType = JSON.parse(customType);
        } catch (e) {
          console.error("Failed to parse frameData.type:", e);
        }
      }
      customType = { ...customType }; // 불변성 유지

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

        // DSL 좌표계를 slotData 규격으로 변환
        customType.slotData = cameraOps.map((op: any) => ({
          centerX: op.x + op.width / 2,
          centerY: op.y + op.height / 2,
          width: op.width,
          height: op.height,
          angle: op.angle || op.rotation || 0,
          rx: op.borderRadius || 0
        }));

        // operations 내의 개별 작업들도 angle 속성 보정
        customType.operations = customType.operations.map((op: any) => ({
          ...op,
          angle: op.angle || op.rotation || 0
        }));
      }
      // 기존 자체 포맷 하위 호환
      else if (customType.slotData) {
        customType.slots = customType.slotData.length;
        customType.slotData = customType.slotData.map((s: any) => ({
          ...s,
          centerX: s.centerX || s.left,
          centerY: s.centerY || s.top,
          angle: s.angle || 0,
          rx: s.rx || 0
        }));
      }

      setSelectedFrameType(customType);
    }
  }, [frameData]);

  // sourceVideo에 카메라 stream 연결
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

  // drawFrame 정의 (인물만 추출하여 투명 배경 유지)
  const drawFrame = useCallback(
    (results?: any) => {
      const canvas = virtualCanvasRef.current;
      const video = sourceVideoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const targetW = 1280;
      const targetH = 720;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // 캔버스 초기화 (완전 투명)
      ctx.clearRect(0, 0, targetW, targetH);

      if (results && results.segmentationMask && results.image && isNukkiMode) {
        let offscreen = (window as any)._nukkiOffCanvas;
        if (!offscreen) {
          offscreen = document.createElement("canvas");
          (window as any)._nukkiOffCanvas = offscreen;
        }
        if (offscreen.width !== targetW || offscreen.height !== targetH) {
          offscreen.width = targetW; offscreen.height = targetH;
        }
        const offCtx = offscreen.getContext("2d");
        if (offCtx) {
          offCtx.clearRect(0, 0, targetW, targetH);
          offCtx.save();
          
          const videoW = results.image.width;
          const videoH = results.image.height;
          const videoRatio = videoW / videoH;
          const canvasRatio = targetW / targetH;
          let vsw, vsh, vsx, vsy;
          
          if (videoRatio > canvasRatio) {
            vsh = videoH; vsw = vsh * canvasRatio; vsx = (videoW - vsw) / 2; vsy = 0;
          } else {
            vsw = videoW; vsh = vsw / canvasRatio; vsx = 0; vsy = (videoH - vsh) / 2;
          }

          // 인물 마스크 생성 및 부드러운 경계 처리
          offCtx.filter = "blur(1.5px)";
          offCtx.drawImage(results.segmentationMask, vsx, vsy, vsw, vsh, 0, 0, targetW, targetH);
          offCtx.filter = "none";
          
          // 마스크 영역에만 원본 영상 덧씌우기
          offCtx.globalCompositeOperation = "source-in";
          offCtx.drawImage(results.image, vsx, vsy, vsw, vsh, 0, 0, targetW, targetH);
          offCtx.restore();
          
          // 메인 캔버스에 인물 결과물 전송 (배경은 clear 되어 있으므로 투명 유지)
          ctx.drawImage(offscreen, 0, 0, targetW, targetH);
        }
      } else {
        // 누끼 모드가 아니거나 모델 로딩 중일 때
        ctx.save();
        ctx.drawImage(video, 0, 0, targetW, targetH);
        ctx.restore();
      }
    },
    [isNukkiMode]
  );

  const { isModelLoading, segmentationReady } = useSegmentation({
    isNukkiMode,
    sourceVideoRef,
    onResults: drawFrame,
  });

  useEffect(() => {
    const canvas = resultCanvasRef.current;
    if (showResult && canvas && selectedFrameType) {
      const isLandscape = selectedFrameType.ratio < 1;
      const canvasSize = selectedFrameType.canvasSize || (isLandscape ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
      const totalW = canvasSize.width;
      const totalH = canvasSize.height;

      const actualRatio = totalH / totalW;
      const outputWidth = 1200;
      const outputHeight = Math.round(outputWidth * actualRatio);

      canvas.width = outputWidth;
      canvas.height = outputHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const isFullImageFrame =
        selectedFrameType.category === "none" ||
        selectedFrameType.id?.includes("none") ||
        (selectedFrameType.slots === 1 &&
          selectedFrameType.slotData?.[0] &&
          (selectedFrameType.slotData[0].width * selectedFrameType.slotData[0].height) / (totalW * totalH) > 0.8);

      // 사진이 프레임 위에 와야 하는지 판단 (누끼 모드이거나 전체 화면 프레임인 경우)
      const isSlotOnTop = isFullImageFrame || isNukkiMode;

      const drawResult = async () => {
        setIsComposing(true);
        try {
          ctx.clearRect(0, 0, outputWidth, outputHeight);
          const scaleX = outputWidth / totalW;
          const scaleY = outputHeight / totalH;

          // 1. 배경색 채우기
          ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
          ctx.fillRect(0, 0, outputWidth, outputHeight);

          // 2. 프레임 배경 이미지 그리기
          if (frameData?.backgroundImage) {
            try {
              const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                const img = new Image();
                if (!frameData.backgroundImage!.startsWith("data:")) img.crossOrigin = "anonymous";
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = frameData.backgroundImage!;
              });
              ctx.drawImage(bgImg, 0, 0, outputWidth, outputHeight);
            } catch (err) { console.warn("Failed to load frame background:", err); }
          }

          // Painter's Algorithm: operations 배열 순서대로 렌더링 (Z-Order 보장)
          const ops = selectedFrameType.operations || [];

          // 만약 사진이 프레임 위에 와야 하는 특수 케이스인 경우 (isSlotOnTop)
          // 여기서는 일반적인 루프를 돌되, takeCamera 작업 시점에 렌더링합니다.
          // 상대방의 isSlotOnTop 로직은 에디터의 operations 순서가 이미 보정되어 있다면 필요 없으나,
          // 하위 호환성을 위해 유지하거나 순차 루프로 해결합니다.

          for (const op of ops) {
            if (op.op === "createCanvas") continue;

            if (op.op === "takeCamera") {
              const slotIdx = op.slot ?? 0;
              const shot = shots[slotIdx];
              const slotRect = getSlotRect(selectedFrameType, slotIdx);
              if (!shot || !slotRect) continue;
              try {
                const shotImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const img = new Image();
                  img.onload = () => resolve(img);
                  img.onerror = reject;
                  img.src = shot;
                });
                const dx = (slotRect.centerX / totalW) * outputWidth;
                const dy = (slotRect.centerY / totalH) * outputHeight;
                const dw = (slotRect.width / totalW) * outputWidth;
                const dh = (slotRect.height / totalH) * outputHeight;
                ctx.save();
                ctx.translate(dx, dy);
                if (slotRect.angle) ctx.rotate((slotRect.angle * Math.PI) / 180);
                
                // 둥근 모서리 처리 (roundRect)
                if (slotRect.rx > 0) {
                  const r = (slotRect.rx / totalW) * outputWidth;
                  ctx.beginPath();
                  ctx.roundRect(-dw / 2, -dh / 2, dw, dh, r);
                  ctx.clip();
                }

                const imgRatio = shotImg.width / shotImg.height;
                const slotRatio = dw / dh;
                let sw, sh, sx, sy;
                if (imgRatio > slotRatio) { sh = shotImg.height; sw = sh * slotRatio; sx = (shotImg.width - sw) / 2; sy = 0; }
                else { sw = shotImg.width; sh = sw / slotRatio; sx = 0; sy = (shotImg.height - sh) / 2; }
                ctx.drawImage(shotImg, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              } catch (e) { console.error(`Shot[${slotIdx}] draw failed:`, e); }
              continue;
            }

            if (op.op === "drawImage") {
              try {
                const src = op.source || op.image_url;
                if (!src) continue;
                const opImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const img = new Image();
                  if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
                  img.onload = () => resolve(img);
                  img.onerror = reject;
                  img.src = src;
                });
                
                const dx = (op.x / totalW) * outputWidth;
                const dy = (op.y / totalH) * outputHeight;
                const dw = (op.width / totalW) * outputWidth;
                const dh = (op.height / totalH) * outputHeight;
                
                ctx.save();
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.translate(dx + dw / 2, dy + dh / 2);
                const rot = op.angle || op.rotation || 0;
                if (rot) ctx.rotate((rot * Math.PI) / 180);

                // 스티커 왜곡 방지 (Object-Contain 로직)
                const imgRatio = opImg.width / opImg.height;
                const boxRatio = dw / dh;
                let renderW = dw;
                let renderH = dh;

                if (imgRatio > boxRatio) {
                  // 이미지가 더 넓음 -> 너비에 맞추고 높이 조절
                  renderH = dw / imgRatio;
                } else {
                  // 이미지가 더 길음 -> 높이에 맞추고 너비 조절
                  renderW = dh * imgRatio;
                }

                ctx.drawImage(opImg, -renderW / 2, -renderH / 2, renderW, renderH);
                ctx.restore();
              } catch (e) { console.warn("drawImage failed:", op, e); }
              continue;
            }

            if (op.op === "drawText") {
              const dx = (op.x / totalW) * outputWidth;
              const dy = (op.y / totalH) * outputHeight;
              const dw = (op.width / totalW) * outputWidth;
              const dh = (op.height / totalH) * outputHeight;
              ctx.save();
              ctx.font = `${op.weight || "normal"} ${(op.fontSize / totalW) * outputWidth}px ${op.fontFamily || "sans-serif"}`;
              ctx.fillStyle = op.color || "#000000";
              ctx.globalAlpha = op.opacity ?? 1;
              ctx.textAlign = (op.align as CanvasTextAlign) || "center";
              ctx.textBaseline = "middle";
              ctx.translate(dx + dw / 2, dy + dh / 2);
              if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
              ctx.fillText(op.text, 0, 0);
              ctx.restore();
              continue;
            }

            if (op.op === "drawPath") {
              const dx = (op.x / totalW) * outputWidth;
              const dy = (op.y / totalH) * outputHeight;
              const dw = (op.width / totalW) * outputWidth;
              const dh = (op.height / totalH) * outputHeight;

              // 배율 계산 보정
              const currentCanvasScale = outputWidth / totalW;
              let finalScale = (op.dslScaleX || (op.unscaledWidth > 1 ? (op.width / op.unscaledWidth) : 1));
              finalScale *= currentCanvasScale;

              if (op.imageSource) {
                // 비트맵 모드 (fabricToDSL에서 생성된 고해상도 이미지)
                try {
                  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                    const i = new Image();
                    i.onload = () => resolve(i);
                    i.onerror = reject;
                    i.src = op.imageSource;
                  });
                  ctx.save();
                  ctx.globalAlpha = op.opacity ?? 1;
                  ctx.translate(dx + dw / 2, dy + dh / 2);
                  if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
                  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
                  ctx.restore();
                } catch (e) { console.warn("Path image failed:", e); }
              } else {
                // 벡터 모드 (Path2D)
                ctx.save();
                ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.translate(dx + dw / 2, dy + dh / 2);
                if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
                
                if (finalScale > 15 || isNaN(finalScale)) finalScale = currentCanvasScale * 2.7;

                ctx.scale(finalScale, finalScale);
                ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
                const p = new Path2D(op.path);
                ctx.strokeStyle = op.stroke || "#000000";
                ctx.lineWidth = op.strokeWidth;
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                ctx.stroke(p);
                ctx.restore();
              }
              continue;
            }
          }

          // 만약 frameOverlay(기존 방식)가 있다면 맨 위에 그리기
          if (frameOverlay) {
            try {
              const overlayImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = frameOverlay;
              });
              ctx.drawImage(overlayImg, 0, 0, outputWidth, outputHeight);
            } catch (e) { console.warn("Overlay failed:", e); }
          }

        } finally {
          setIsComposing(false);
        }
      };
      drawResult();
    }
  }, [showResult, shots, frameOverlay, selectedFrameType, frameData?.backgroundColor]);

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
      
      const renderPath = (op: any) => {
        const dx = op.x;
        const dy = op.y;
        const dw = op.width;
        const dh = op.height;

        // 배율 폭주 방지: 데이터가 깨졌을 때만 현재 캔버스 대비 기본 배율 적용
        let finalScale = op.dslScaleX || (dw / (op.unscaledWidth > 1 ? op.unscaledWidth : 1));
        if (finalScale > 15 || isNaN(finalScale)) finalScale = 1080 / 400;

        ctx.save();
        ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
        ctx.globalAlpha = op.opacity ?? 1;
        ctx.translate(dx + dw / 2, dy + dh / 2);
        if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
        
        ctx.scale(finalScale, finalScale);
        ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
        
        const p = new Path2D(op.path);
        ctx.strokeStyle = op.stroke || "#000000";
        ctx.lineWidth = op.strokeWidth;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        
        ctx.beginPath();
        ctx.stroke(p);
        ctx.restore();
      };

      for (const op of pathOps) {
        renderPath(op);
      }
    }
  }, [selectedFrameType]);

  return (
    <div className="fixed inset-0 bg-[#121212] flex flex-col items-center justify-center overflow-hidden font-jua">
      <canvas ref={virtualCanvasRef} className="hidden" />
      <video ref={sourceVideoRef} autoPlay playsInline muted className="hidden" />

      <TopControls
        onBack={onBack}
        isNukkiMode={isNukkiMode}
        setIsNukkiMode={setIsNukkiMode}
        toggleCamera={toggleCamera}
        deviceOrientation={isLandscapeUI ? "landscape" : "portrait"}
        isLandscapeUI={isLandscapeUI}
        timer={timer}
        setTimer={setTimer}
      />

      <div className="flex-1 w-full flex flex-col items-center justify-center p-4">
        <div
          ref={frameContainerRef}
          className="relative shadow-2xl transition-all duration-300 overflow-hidden bg-white"
          style={(() => {
            const ratioVal = selectedFrameType?.canvasSize
              ? selectedFrameType.canvasSize.width / selectedFrameType.canvasSize.height
              : (selectedFrameType?.ratio ? 1 / selectedFrameType.ratio : 1 / 1.4);
            const maxW = isLandscapeUI ? "70vh" : "90vw";
            const maxH = isLandscapeUI ? "85vh" : "75vh";
            return {
              containerType: "inline-size",
              width: `min(${maxW}, calc(${maxH} * ${ratioVal}))`,
              height: `min(${maxH}, calc(${maxW} / ${ratioVal}))`,
              backgroundColor: frameData?.backgroundColor || "#FFFFFF",
            };
          })()}
        >
          {frameData?.backgroundImage && (
            <div
              className="absolute inset-0 z-0 bg-center bg-cover pointer-events-none"
              style={{ backgroundImage: `url(${frameData.backgroundImage})` }}
            />
          )}

          {/* operations 배열 순서대로 렌더링 (index = z-order 보장) */}
          {selectedFrameType?.operations?.map((op: any, opIdx: number) => {
            const canvasSize = selectedFrameType.canvasSize || { width: 1080, height: 1920 };
            const zIdx = opIdx + 1;

            if (op.op === "takeCamera") {
              const slotIdx = op.slot ?? 0;
              const slot = getSlotRect(selectedFrameType, slotIdx);
              if (!slot) return null;
              const isActive = shots.length === slotIdx;
              const hasShot = shots.length > slotIdx;
              return (
                <SlotVideo
                  key={`slot-${slotIdx}`}
                  stream={stream}
                  isMirror={isMirror}
                  isNukkiMode={isNukkiMode}
                  virtualCanvasRef={virtualCanvasRef}
                  slot={slot}
                  frameType={selectedFrameType}
                  shot={hasShot ? shots[slotIdx] : undefined}
                  isActive={isActive}
                  zIndex={zIdx}
                />
              );
            }

            if (op.op === "drawImage") {
              return (
                <img
                  key={`img-${opIdx}`}
                  src={op.source || op.image_url}
                  className="absolute pointer-events-none object-contain"
                  style={{
                    zIndex: zIdx,
                    left: `${(op.x / canvasSize.width) * 100}%`,
                    top: `${(op.y / canvasSize.height) * 100}%`,
                    width: `${(op.width / canvasSize.width) * 100}%`,
                    height: `${(op.height / canvasSize.height) * 100}%`,
                    transform: `rotate(${op.angle || op.rotation || 0}deg)`,
                    opacity: op.opacity ?? 1,
                    objectFit: "contain",
                  }}
                />
              );
            }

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
            }

            return null;
          })}

          {/* pathCanvas: drawPath 전용 — 항상 최상단 고정 (z-50) */}
          <canvas
            ref={pathCanvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ zIndex: 50, width: "100%", height: "100%" }}
          />

          <AnimatePresence>
            {showFlash && (
              <motion.div
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="absolute inset-0 bg-white z-[60] pointer-events-none"
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {countdown !== null && (
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1.2, opacity: 1 }}
                exit={{ scale: 2, opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center z-[70] pointer-events-none"
              >
                <span className="text-white text-8xl font-black drop-shadow-[0_0_20px_rgba(0,0,0,0.5)] font-jua">
                  {countdown}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <CaptureButtonControls
        isLandscapeUI={isLandscapeUI}
        deviceOrientation={isLandscapeUI ? "landscape" : "portrait"}
        onBack={onBack}
        handleCaptureClick={handleCaptureClick}
        isDisabled={isCapturing}
        countdown={countdown}
        needsLandscape={needsLandscape}
        timerDuration={timer}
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
        isNukkiMode={isNukkiMode}
      />

      <FinalResultOverlay
        showResult={showResult}
        isFrameLandscape={isFrameLandscape}
        selectedFrameType={selectedFrameType}
        resultCanvasRef={resultCanvasRef}
        frameData={frameData}
        isSaved={isSaved}
        setIsSaved={setIsSaved}
        onBack={onBack}
        resetCapture={resetCapture}
        onGoToMyPage={onGoToMyPage}
      />

      {/* 카메라 에러 메시지 */}
      {cameraError && (
        <div className="absolute inset-0 bg-black/80 z-[200] flex flex-col items-center justify-center p-8 text-center">
          <Camera size={48} className="text-gray-500 mb-4" />
          <h3 className="text-white font-bold text-xl mb-2">카메라를 연결할 수 없어요</h3>
          <p className="text-gray-400 mb-6">{cameraError}</p>
          <Button onClick={startCamera} className="bg-cotton-pink hover:bg-cotton-pink/90">
            다시 시도하기
          </Button>
        </div>
      )}
    </div>
  );
}
