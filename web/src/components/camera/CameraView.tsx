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

export default function CameraView({
  onBack,
  onComplete,
  frameData,
}: {
  onBack: () => void;
  onComplete?: (shots: string[]) => void;
  frameData: {
    id: number | null;
    url: string;
    type: any;
    backgroundColor?: string;
    backgroundImage?: string;
  } | null;
}) {
  // 상태 관리
  const [selectedFrameType, setSelectedFrameType] = useState<any>(null);
  const [frameOverlay, setFrameOverlay] = useState<string | null>(null);
  const [isNukkiMode, setIsNukkiMode] = useState(false);
  const [selectedScene, setSelectedScene] = useState<any>(null);
  const selectedSceneRef = useRef<any>(null);

  useEffect(() => {
    selectedSceneRef.current = selectedScene;
  }, [selectedScene]);

  // DOM Refs
  const sourceVideoRef = useRef<HTMLVideoElement>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameContainerRef = useRef<HTMLDivElement>(null);
  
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
  });

  // 프레임 데이터 연동 (PRESET_DSL 파싱 포함)
  useEffect(() => {
    if (frameData) {
      setFrameOverlay(frameData.url); // ERD의 image_url
      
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
        // 1. 메인 캔버스에 선택한 배경(scene) 먼저 깔기
        const sceneId = selectedSceneRef.current?.id || "bokeh";
        const bgImg = sceneImagesRef.current[sceneId];
        if (bgImg) {
          ctx.drawImage(bgImg, 0, 0, targetW, targetH);
        } else {
          ctx.fillStyle = "#2A2A2A";
          ctx.fillRect(0, 0, targetW, targetH);
        }

        // 2. 임시 캔버스(오프스크린) 가져오기
        let offCanvas = (window as any)._nukkiOffscreenCanvas;
        if (!offCanvas) {
          offCanvas = document.createElement("canvas");
          (window as any)._nukkiOffscreenCanvas = offCanvas;
        }
        offCanvas.width = targetW;
        offCanvas.height = targetH;
        const offCtx = offCanvas.getContext("2d");
        if (!offCtx) return;

        offCtx.save();
        offCtx.clearRect(0, 0, targetW, targetH);

        // 3. 오프스크린 캔버스에 마스크를 그린다 (알파 채널 확보)
        offCtx.drawImage(results.segmentationMask, 0, 0, targetW, targetH);

        // 4. source-in 합성으로 원본 비디오를 마스크 영역(사람)에만 덮어씌운다
        offCtx.globalCompositeOperation = "source-in";
        offCtx.drawImage(results.image, 0, 0, targetW, targetH);
        offCtx.restore();

        // 5. 완벽하게 누끼가 따진 사람(오프스크린 캔버스)을 메인 캔버스(배경 위)에 그린다
        ctx.drawImage(offCanvas, 0, 0, targetW, targetH);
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

      const drawResult = async () => {
        // 1. 비율 및 크기 계산 (가로/세로 자동 감지)
        const isLandscape = selectedFrameType.ratio > 1;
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

        ctx.clearRect(0, 0, outputWidth, outputHeight);

        // 2. 배경색 칠하기
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        const scaleX = outputWidth / totalW;
        const scaleY = outputHeight / totalH;

        // 3. 사진(shots) 그리기 - getSlotRect를 사용하여 미리보기/리뷰와 동일한 좌표 계산
        const totalSlots = selectedFrameType.slots || selectedFrameType.slotData?.length || 1;
        
        for (let i = 0; i < totalSlots && i < shots.length; i++) {
          const slotRect = getSlotRect(selectedFrameType, i);
          const shot = shots[i];
          if (!slotRect || !shot) continue;

          try {
            const shotImg = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error("Failed to load shot"));
              img.src = shot;
            });

            // ShotReviewOverlay와 동일한 좌표 변환 (centerX/centerY → 출력 캔버스 좌표)
            const dx = (slotRect.centerX - slotRect.width / 2) * scaleX;
            const dy = (slotRect.centerY - slotRect.height / 2) * scaleY;
            const dw = slotRect.width * scaleX;
            const dh = slotRect.height * scaleY;

            ctx.save();
            ctx.translate(dx + dw / 2, dy + dh / 2);
            if (slotRect.angle) ctx.rotate((slotRect.angle * Math.PI) / 180);

            // object-cover 방식으로 이미지 크롭
            const imgRatio = shotImg.width / shotImg.height;
            const slotRatio = dw / dh;
            let sw, sh, sx, sy;
            if (imgRatio > slotRatio) {
              sh = shotImg.height;
              sw = sh * slotRatio;
              sx = (shotImg.width - sw) / 2;
              sy = 0;
            } else {
              sw = shotImg.width;
              sh = sw / slotRatio;
              sx = 0;
              sy = (shotImg.height - sh) / 2;
            }
            ctx.drawImage(shotImg, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
            ctx.restore();
          } catch (e) {
            console.error(`Shot[${i}] draw failed:`, e);
          }
        }

        // 5. 프레임 오버레이(디자인) 그리기 (사진 위에 덮어서 스티커/테두리가 사진 위에 표시됨)
        // 프레임 이미지의 슬롯 영역은 투명(PNG alpha)이므로 사진이 투명 영역을 통해 보임
        if (frameOverlay) {
          try {
            const frameImg = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              if (!frameOverlay.startsWith("data:")) {
                img.crossOrigin = "anonymous";
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error("Failed to load frame overlay"));
                img.src = frameOverlay.includes('?') ? `${frameOverlay}&t=${Date.now()}` : `${frameOverlay}?t=${Date.now()}`;
              } else {
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error("Failed to load data frame overlay"));
                img.src = frameOverlay;
              }
            });
            ctx.drawImage(frameImg, 0, 0, outputWidth, outputHeight);
          } catch (e) {
            console.error("Frame overlay draw failed:", e);
          }
        }

        // 5. 스티커들 그리기 (가장 위에 위치)
        if (selectedFrameType.operations) {
          const stickerOps = selectedFrameType.operations.filter((op: any) => op.op === "drawImage");
          for (const op of stickerOps) {
            try {
              const src = op.source || op.image_url;
              if (src) {
                const opImg = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const img = new Image();
                  if (!src.startsWith("data:")) {
                    img.crossOrigin = "anonymous";
                    img.onload = () => resolve(img);
                    img.onerror = () => reject(new Error("Failed to load operation image"));
                    img.src = src.includes('?') ? `${src}&t=${Date.now()}` : `${src}?t=${Date.now()}`;
                  } else {
                    img.onload = () => resolve(img);
                    img.onerror = () => reject(new Error("Failed to load data operation image"));
                    img.src = src;
                  }
                });

                const dx = op.x * scaleX;
                const dy = op.y * scaleY;
                const dw = op.width * scaleX;
                const dh = op.height * scaleY;

                ctx.save();
                ctx.translate(dx + dw / 2, dy + dh / 2);
                const rotationAngle = op.angle || op.rotation || 0;
                if (rotationAngle) ctx.rotate((rotationAngle * Math.PI) / 180);
                ctx.drawImage(opImg, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              }
            } catch (e) {
              console.warn("Sticker draw failed:", op, e);
            }
          }
        }
      };
      drawResult();
    }
  }, [showResult, shots, frameOverlay, selectedFrameType, frameData?.backgroundColor]);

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
          top: "-9999px",
          left: "-9999px",
          width: "640px",
          height: "480px",
          opacity: 0.01,
          pointerEvents: "none",
        }}
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).play().catch(console.error);
        }}
      />

      {/* 상단 컨트롤 바 */}
      <TopControls
        onBack={onBack}
        isNukkiMode={isNukkiMode}
        setIsNukkiMode={setIsNukkiMode}
        toggleCamera={toggleCamera}
        deviceOrientation={deviceOrientation}
        isLandscapeUI={isLandscapeUI}
        timer={timer}
        setTimer={setTimer}
      />

      {/* 메인 카메라 영역 */}
      <div className="flex-1 relative flex items-center justify-center p-4 bg-[#1A1A1A] overflow-hidden">
        {/* 프레임 미리보기 컨테이너 */}
        <div
          ref={frameContainerRef}
          className="relative shadow-2xl transition-all duration-300 overflow-hidden bg-white"
          style={{
            aspectRatio: selectedFrameType?.canvasSize 
              ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`
              : (selectedFrameType?.ratio ? (isFrameLandscape ? `${selectedFrameType.ratio} / 1` : `1 / ${selectedFrameType.ratio}`) : "1 / 1.4"),
            width: (selectedFrameType?.canvasSize ? selectedFrameType.canvasSize.width > selectedFrameType.canvasSize.height : isFrameLandscape) ? "90%" : "auto",
            height: (selectedFrameType?.canvasSize ? selectedFrameType.canvasSize.width > selectedFrameType.canvasSize.height : isFrameLandscape) ? "auto" : "80vh",
            maxHeight: "calc(100vh - 280px)",
            maxWidth: (selectedFrameType?.canvasSize ? selectedFrameType.canvasSize.width > selectedFrameType.canvasSize.height : isFrameLandscape) ? "800px" : "450px",
            backgroundColor: frameData?.backgroundColor || "#FFFFFF",
          }}
        >
          {/* 1. 배경 이미지 */}
          {frameData?.backgroundImage && (
            <div 
              className="absolute inset-0 z-0 bg-center bg-cover pointer-events-none"
              style={{ backgroundImage: `url(${frameData.backgroundImage})` }}
            />
          )}

          {/* 2. 카메라 슬롯들 (사진 -> 프레임 오버레이 순서로 렌더링) */}
          {selectedFrameType && Array.from({ length: selectedFrameType.slots }).map((_, i) => (
            <SlotVideo
              key={i}
              stream={stream}
              isMirror={isMirror}
              isNukkiMode={isNukkiMode}
              virtualCanvasRef={virtualCanvasRef}
              slot={getSlotRect(selectedFrameType, i)}
              frameType={selectedFrameType}
              shot={shots[i]}
              isActive={i === shots.length}
            />
          ))}

          {/* 3. 프레임 디자인 오버레이 */}
          {frameOverlay && (
            <img
              src={frameOverlay}
              alt="frame overlay"
              className="absolute inset-0 w-full h-full z-30 pointer-events-none"
              style={{ objectFit: "fill" }}
              referrerPolicy="no-referrer"
            />
          )}

          {/* 4. DSL 스티커 미리보기 */}
          {selectedFrameType?.operations?.filter((op: any) => op.op === "drawImage").map((op: any, idx: number) => {
            const scaleX = 100 / (selectedFrameType.canvasSize?.width || 1080);
            const scaleY = 100 / (selectedFrameType.canvasSize?.height || 1920);
            return (
              <img
                key={`sticker-${idx}`}
                src={op.source || op.image_url}
                className="absolute z-40 pointer-events-none"
                style={{
                  left: `${op.x * scaleX}%`,
                  top: `${op.y * scaleY}%`,
                  width: `${op.width * scaleX}%`,
                  height: `${op.height * scaleY}%`,
                  transform: `rotate(${op.angle || 0}deg)`,
                  objectFit: "contain"
                }}
              />
            );
          })}

          {/* 캡처 플래시 효과 */}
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
          
          {/* 카운트다운 숫자 */}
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

      {/* 하단 캡처 컨트롤 */}
      <CaptureButtonControls
        isLandscapeUI={isLandscapeUI}
        deviceOrientation={deviceOrientation}
        onBack={onBack}
        handleCaptureClick={handleCaptureClick}
        isDisabled={isCapturing}
        countdown={countdown}
        needsLandscape={needsLandscape}
        timerDuration={timer}
      />

      {/* 오버레이들 */}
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
        frameData={frameData}
        isSaved={isSaved}
        setIsSaved={setIsSaved}
        onBack={onBack}
        resetCapture={resetCapture}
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
