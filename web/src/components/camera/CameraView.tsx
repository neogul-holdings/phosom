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
        customType.slots = customType.slots || 4; // 기본 4컷 기준
        customType.ratio = customType.ratio || 1.4; // 기본 비율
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
        // 1. 비율 및 크기 계산
        const isDSL = !!selectedFrameType.operations;
        const totalW = selectedFrameType.canvasSize?.width || (isDSL ? 1080 : 1000);
        const totalH = selectedFrameType.canvasSize?.height || (isDSL ? Math.round(1080 * (selectedFrameType.ratio || 1.4)) : Math.round(1000 * (selectedFrameType.ratio || 1.4)));
        
        const actualRatio = totalH / totalW;
        const outputWidth = 1200;
        const outputHeight = Math.round(outputWidth * actualRatio);

        canvas.width = outputWidth;
        canvas.height = outputHeight;

        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        ctx.clearRect(0, 0, outputWidth, outputHeight);

        // 2. 배경색 칠하기
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        // 3. 배경 이미지 그리기
        const bgImageSrc = frameData?.backgroundImage ?? null;
        if (bgImageSrc) {
          try {
            const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              if (!bgImageSrc.startsWith("data:")) img.crossOrigin = "anonymous";
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error("Failed to load background image"));
              img.src = bgImageSrc;
            });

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
          } catch (e) {
            console.warn(e);
          }
        }

        const scaleX = outputWidth / totalW;
        const scaleY = outputHeight / totalH;

        // 4. 사진들 그리기
        const isCustom = !!selectedFrameType.slotData;
        const totalSlots = isCustom ? selectedFrameType.slotData.length : Math.max(1, selectedFrameType.slots);

        for (let i = 0; i < totalSlots; i++) {
          const shotDataURL = shots[i];
          if (!shotDataURL) continue;

          try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error(`Failed to load shot ${i}`));
              img.src = shotDataURL;
            });

            const slotRect = getSlotRect(selectedFrameType, i);
            if (!slotRect) continue;

            ctx.save();
            ctx.translate(slotRect.centerX * scaleX, slotRect.centerY * scaleY);
            ctx.rotate((slotRect.angle * Math.PI) / 180);

            const w = slotRect.width * scaleX;
            const h = slotRect.height * scaleY;
            const x = -w / 2;
            const y = -h / 2;

            ctx.beginPath();
            if (slotRect.rx > 0) {
              const r = Math.min(slotRect.rx * scaleX, w / 2, h / 2);
              if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
              else ctx.rect(x, y, w, h);
            } else {
              ctx.rect(x, y, w, h);
            }
            ctx.clip();

            const imgRatio = img.width / img.height;
            const slotRatio = w / h;
            let sx, sy, sw, sh;
            if (imgRatio > slotRatio) {
              sw = img.height * slotRatio;
              sh = img.height;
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
          } catch (e) {
            console.warn(e);
          }
        }

        // 5. 프레임 오버레이(디자인) 그리기
        if (frameOverlay) {
          try {
            const frameImg = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              if (!frameOverlay.startsWith("data:")) img.crossOrigin = "anonymous";
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error("Failed to load frame overlay"));
              // 캐시 우회를 위해 타임스탬프 추가
              img.src = frameOverlay.includes('?') ? `${frameOverlay}&t=${Date.now()}` : `${frameOverlay}?t=${Date.now()}`;
            });
            ctx.drawImage(frameImg, 0, 0, outputWidth, outputHeight);
          } catch (e) {
            console.error("Frame overlay draw failed:", e);
          }
        } else if (!isCustom && !selectedFrameType.id?.startsWith("none")) {
          ctx.strokeStyle = "#E5E5E5";
          ctx.lineWidth = 2;
          for (let i = 0; i < totalSlots; i++) {
            const slotRect = getSlotRect(selectedFrameType, i);
            if (slotRect) {
              ctx.strokeRect(
                (slotRect.centerX - slotRect.width / 2) * scaleX,
                (slotRect.centerY - slotRect.height / 2) * scaleY,
                slotRect.width * scaleX,
                slotRect.height * scaleY
              );
            }
          }
        }
      };
      drawResult();
    }
  }, [showResult, shots, frameOverlay, selectedFrameType, frameData?.backgroundColor, frameData?.backgroundImage]);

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
      <div className="flex-1 relative flex items-center justify-center p-4">
        {/* 프레임 미리보기 컨테이너 */}
        <div
          ref={frameContainerRef}
          className="relative shadow-2xl transition-all duration-500 overflow-hidden bg-white"
          style={{
            aspectRatio: selectedFrameType?.ratio 
              ? (isFrameLandscape ? `${selectedFrameType.ratio} / 1` : `1 / ${selectedFrameType.ratio}`)
              : (selectedFrameType?.canvasSize ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}` : "1 / 1.4"),
            height: isLandscapeUI ? "85vh" : "auto",
            width: isLandscapeUI ? "auto" : "100%",
            maxWidth: isLandscapeUI ? "none" : "450px",
            backgroundColor: frameData?.backgroundColor || "#FFFFFF",
          }}
        >
          {/* 배경 이미지 (에디터 전용) */}
          {frameData?.backgroundImage && (
            <div 
              className="absolute inset-0 z-0 bg-center bg-cover pointer-events-none"
              style={{ backgroundImage: `url(${frameData.backgroundImage})` }}
            />
          )}

          {/* 카메라 슬롯들 */}
          {selectedFrameType && Array.from({ length: selectedFrameType.slots }).map((_, i) => (
            <SlotVideo
              key={i}
              stream={stream}
              isMirror={isMirror}
              isNukkiMode={isNukkiMode}
              virtualCanvasRef={virtualCanvasRef}
              slot={getSlotRect(selectedFrameType, i)}
              frameType={selectedFrameType}
            />
          ))}

          {/* 프레임 디자인 오버레이 (image_url) */}
          {frameOverlay && (
            <img
              src={frameOverlay}
              alt="frame overlay"
              className="absolute inset-0 w-full h-full object-fill z-30 pointer-events-none"
              referrerPolicy="no-referrer"
            />
          )}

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
