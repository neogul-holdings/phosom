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

  // 프레임 데이터 연동 및 표준화 (DSL이 없으면 기본 operations 생성)
  useEffect(() => {
    if (frameData) {
      let customType = frameData.type;
      if (typeof customType === "string") {
        try { customType = JSON.parse(customType); } catch (e) { console.error("Parse error:", e); }
      }
      customType = { ...customType };

      // 1. 캔버스 기준 사이즈 설정 (동기화의 핵심)
      const isLandscape = (customType.ratio && customType.ratio < 1) || (frameData.type?.canvasSize?.width > frameData.type?.canvasSize?.height);
      const totalW = customType.canvasSize?.width || (isLandscape ? 1920 : 1080);
      const totalH = customType.canvasSize?.height || (isLandscape ? 1080 : 1920);
      customType.canvasSize = { width: totalW, height: totalH };

      // 2. DSL 데이터가 없는 경우 (일반 이미지 프레임) Fallback 생성
      if (!customType.operations) {
        const ops: any[] = [];
        
        // [레이어 1] 배경 이미지 (있는 경우)
        if (frameData.backgroundImage) {
          ops.push({ op: "drawImage", kind: "background", x: 0, y: 0, width: totalW, height: totalH, source: frameData.backgroundImage });
        }

        // [레이어 2] 카메라 슬롯 (slotData 기반 혹은 기본 생성)
        const slotsCount = customType.slots || customType.slotData?.length || 1;
        const slotData = customType.slotData || [];
        
        for (let i = 0; i < slotsCount; i++) {
          const s = slotData[i] || { centerX: totalW / 2, centerY: totalH / 2, width: totalW * 0.8, height: totalH * 0.8, angle: 0, rx: 0 };
          ops.push({
            op: "takeCamera",
            slot: i,
            x: s.centerX - s.width / 2,
            y: s.centerY - s.height / 2,
            width: s.width,
            height: s.height,
            angle: s.angle || 0,
            borderRadius: s.rx || 0
          });
        }

        // [레이어 3] 프레임 오버레이 이미지
        if (frameData.url) {
          ops.push({ op: "drawImage", kind: "overlay", x: 0, y: 0, width: totalW, height: totalH, source: frameData.url });
        }

        customType.operations = ops;
      }

      // 3. 기존 슬롯 데이터 규격화 (하위 호환성)
      // [MVP 전략] 정합성을 위해 불변성을 유지하며 0, 1, 2... 인덱스를 강제 할당
      const cameraOpsOnly = customType.operations.filter((op: any) => op.op === "takeCamera");
      
      const normalizedOperations = customType.operations.map((op: any) => {
        if (op.op === "takeCamera") {
          const idx = cameraOpsOnly.indexOf(op);
          return { ...op, slot: idx };
        }
        return op;
      });

      customType.operations = normalizedOperations;
      const cameraOps = normalizedOperations.filter((op: any) => op.op === "takeCamera");

      customType.slots = cameraOps.length;
      customType.slotData = cameraOps.map((op: any) => ({
        centerX: Number(op.x || 0) + Number(op.width || 0) / 2,
        centerY: Number(op.y || 0) + Number(op.height || 0) / 2,
        width: Number(op.width || 0),
        height: Number(op.height || 0),
        angle: Number(op.angle || op.rotation || 0),
        rx: Number(op.borderRadius || 0)
      }));

      setSelectedFrameType(customType);
      if (!frameOverlay && frameData.url) setFrameOverlay(frameData.url);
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

      // [핵심 수정] 하드코딩된 1280x720 대신 활성 슬롯의 비율을 사용
      const currentSlotIndex = Math.min(shots.length, (selectedFrameType?.slots || 1) - 1);
      const slot = selectedFrameType?.slotData?.[currentSlotIndex];
      
      let targetW = 1280;
      let targetH = 720;

      if (slot) {
        const slotRatio = slot.width / slot.height;
        // 해상도 기준: 긴 축을 1080px 정도로 설정하여 품질 유지
        if (slotRatio > 1) { // 가로형 슬롯
          targetW = 1080;
          targetH = Math.round(1080 / slotRatio);
        } else { // 세로형 슬롯
          targetH = 1080;
          targetW = Math.round(1080 * slotRatio);
        }
      }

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
        // 누끼 모드가 아니거나 모델 로딩 중일 때 (비율 맞춰서 Center-Crop 그리기)
        const videoW = video.videoWidth || targetW;
        const videoH = video.videoHeight || targetH;
        const videoRatio = videoW / videoH;
        const canvasRatio = targetW / targetH;
        let vsw, vsh, vsx, vsy;

        if (videoRatio > canvasRatio) {
          vsh = videoH; vsw = vsh * canvasRatio; vsx = (videoW - vsw) / 2; vsy = 0;
        } else {
          vsw = videoW; vsh = vsw / canvasRatio; vsx = 0; vsy = (videoH - vsh) / 2;
        }

        ctx.save();
        ctx.drawImage(video, vsx, vsy, vsw, vsh, 0, 0, targetW, targetH);
        ctx.restore();
      }
    },
    [isNukkiMode, selectedFrameType, shots.length]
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
          
          // 1. 기준 사이즈 및 배율 계산
          const totalW = selectedFrameType.canvasSize.width;
          const totalH = selectedFrameType.canvasSize.height;
          const scale = outputWidth / totalW;

          // 2. 배경색 채우기
          ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
          ctx.fillRect(0, 0, outputWidth, outputHeight);

          // 3. 순차 렌더링 (Painter's Algorithm)
          const ops = selectedFrameType.operations || [];
          for (const op of ops) {
            const dx = op.x * scale;
            const dy = op.y * scale;
            const dw = op.width * scale;
            const dh = op.height * scale;

            // [A] 사진 촬영 슬롯
            if (op.op === "takeCamera") {
              const shot = shots[op.slot ?? 0];
              if (!shot) continue;
              try {
                const shotImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const img = new Image();
                  img.onload = () => resolve(img);
                  img.onerror = reject;
                  img.src = shot;
                });

                ctx.save();
                ctx.translate(dx + dw / 2, dy + dh / 2);
                if (op.angle) ctx.rotate((op.angle * Math.PI) / 180);
                
                // 둥근 모서리 클리핑
                if (op.borderRadius > 0) {
                  const r = op.borderRadius * scale;
                  ctx.beginPath();
                  ctx.roundRect(-dw / 2, -dh / 2, dw, dh, r);
                  ctx.clip();
                }

                // 사진 비율 유지 (Object-Cover)
                const imgRatio = shotImg.width / shotImg.height;
                const slotRatio = dw / dh;
                let sw, sh, sx, sy;
                if (imgRatio > slotRatio) {
                  sh = shotImg.height; sw = sh * slotRatio; sx = (shotImg.width - sw) / 2; sy = 0;
                } else {
                  sw = shotImg.width; sh = sw / slotRatio; sx = 0; sy = (shotImg.height - sh) / 2;
                }
                ctx.drawImage(shotImg, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              } catch (e) { console.warn(`Shot ${op.slot} fail:`, e); }
              continue;
            }

            // [B] 이미지 (스티커 및 프레임)
            if (op.op === "drawImage") {
              const src = op.source || op.image_url;
              if (!src) continue;
              try {
                const opImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const img = new Image();
                  if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
                  img.onload = () => resolve(img);
                  img.onerror = reject;
                  img.src = src;
                });

                ctx.save();
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.translate(dx + dw / 2, dy + dh / 2);
                const rot = op.angle || op.rotation || 0;
                if (rot) ctx.rotate((rot * Math.PI) / 180);

                // 스티커 비율 유지 (Object-Contain) - 찌그러짐 방지
                const imgRatio = opImg.width / opImg.height;
                const boxRatio = dw / dh;
                let rw = dw, rh = dh;
                if (imgRatio > boxRatio) rh = dw / imgRatio;
                else rw = dh * imgRatio;

                ctx.drawImage(opImg, -rw / 2, -rh / 2, rw, rh);
                ctx.restore();
              } catch (e) { console.warn("Image fail:", e); }
              continue;
            }

            // [C] 텍스트
            if (op.op === "drawText") {
              ctx.save();
              ctx.font = `${op.weight || "normal"} ${op.fontSize * scale}px ${op.fontFamily || "sans-serif"}`;
              ctx.fillStyle = op.color || "#000000";
              ctx.globalAlpha = op.opacity ?? 1;
              ctx.textAlign = (op.align as CanvasTextAlign) || "center";
              ctx.textBaseline = "middle";
              ctx.translate(dx + dw / 2, dy + dh / 2);
              if (op.rotation || op.angle) ctx.rotate(((op.rotation || op.angle) * Math.PI) / 180);
              ctx.fillText(op.text, 0, 0);
              ctx.restore();
              continue;
            }

            // [D] 선 (Path)
            if (op.op === "drawPath") {
              if (op.imageSource) {
                try {
                  const pathImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = reject;
                    img.src = op.imageSource;
                  });
                  ctx.save();
                  ctx.globalAlpha = op.opacity ?? 1;
                  ctx.translate(dx + dw / 2, dy + dh / 2);
                  if (op.rotation || op.angle) ctx.rotate(((op.rotation || op.angle) * Math.PI) / 180);
                  ctx.drawImage(pathImg, -dw / 2, -dh / 2, dw, dh);
                  ctx.restore();
                } catch (e) { console.warn("Path fail:", e); }
              } else if (op.path) {
                // [신규] 벡터 방식 렌더링 (imageSource가 없을 때)
                ctx.save();
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
                
                ctx.translate(dx + dw / 2, dy + dh / 2);
                const rot = op.rotation || op.angle || 0;
                if (rot) ctx.rotate((rot * Math.PI) / 180);
                
                // 배율 계산: DSL 상의 배율에 최종 출력 배율(scale)을 곱함
                const finalPathScale = (op.dslScaleX || 1) * scale;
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
              continue;
            }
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

        const scale = canvas.width / (selectedFrameType.canvasSize.width || 1080);

        ctx.save();
        ctx.globalAlpha = op.opacity ?? 1;
        ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
        
        ctx.translate(dx + dw / 2, dy + dh / 2);
        const rot = op.rotation || op.angle || 0;
        if (rot) ctx.rotate((rot * Math.PI) / 180);
        
        // 배율 계산: DSL 상의 배율에 현재 컨테이너 배율(scale)을 곱함
        const finalPathScale = (op.dslScaleX || 1) * scale;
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

          {/* 통합 렌더링 엔진: operations 배열 순서대로 실시간 화면 구성 */}
          {selectedFrameType?.operations?.map((op: any, opIdx: number) => {
            const canvasSize = selectedFrameType.canvasSize;
            const zIdx = opIdx + 1;

            // [A] 카메라 슬롯 (Live Video / Photo)
            if (op.op === "takeCamera") {
              const slotIdx = op.slot ?? 0;
              const isActive = shots.length === slotIdx;
              const hasShot = shots.length > slotIdx;
              
              // 슬롯 데이터 규격화 (SlotVideo 호환)
              const slotRect = {
                centerX: op.x + op.width / 2,
                centerY: op.y + op.height / 2,
                width: op.width,
                height: op.height,
                angle: op.angle || 0,
                rx: op.borderRadius || 0
              };

              return (
                <SlotVideo
                  key={`slot-${slotIdx}`}
                  stream={stream}
                  isMirror={isMirror}
                  isNukkiMode={isNukkiMode}
                  virtualCanvasRef={virtualCanvasRef}
                  slot={slotRect}
                  frameType={selectedFrameType}
                  shot={hasShot ? shots[slotIdx] : undefined}
                  isActive={isActive}
                  zIndex={zIdx}
                />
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
                    fontSize: `${(op.fontSize / canvasSize.width) * 100}cqw`, // 컨테이너 기준 폰트 크기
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

          {/* 패스 캔버스: 낙서 등 (항상 최상단, 결과/리뷰 화면에서는 숨김) */}
          <canvas
            ref={pathCanvasRef}
            className={cn(
              "absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-300",
              (showResult || !!pendingShot) ? "opacity-0" : "opacity-100"
            )}
            style={{ zIndex: 100, width: "100%", height: "100%" }}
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
