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
  const pathCanvasRef = useRef<HTMLCanvasElement>(null);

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
    // 실제 누끼 배경으로 사용할 이미지를 로드
    let bgUrl = frameOverlay;
    if (selectedFrameType?.operations) {
      const drawImageOp = selectedFrameType.operations.find((op: any) => op.op === "drawImage");
      if (drawImageOp?.url) bgUrl = drawImageOp.url;
    }
    if (frameData?.backgroundImage) bgUrl = frameData.backgroundImage;

    if (bgUrl) {
      const img = new Image();
      if (!bgUrl.startsWith("data:")) img.crossOrigin = "anonymous";
      img.onload = () => { sceneImagesRef.current["custom-frame"] = img; };
      img.src = bgUrl;
    }
  }, [frameOverlay, selectedFrameType, frameData?.backgroundImage]);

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
    // 사용자가 명시적으로 배경을 선택하지 않았을 때만 기본값 설정
    if (isNukkiMode && !selectedScene) {
      let bgUrl = frameData?.backgroundImage || frameOverlay;

      // DSL 내에 drawImage 작업이 있다면 해당 이미지(배경)를 우선 추출
      if (selectedFrameType?.operations) {
        const drawImageOp = selectedFrameType.operations.find((op: any) => op.op === "drawImage");
        if (drawImageOp?.url) {
          bgUrl = drawImageOp.url;
        }
      }

      if (bgUrl) {
        setSelectedScene({ id: "custom-frame", name: "내가 만든 프레임", url: bgUrl });
      } else {
        setSelectedScene(SCENES.find((s) => s.id === "none") || SCENES[0]);
      }
    }
  }, [frameOverlay, isNukkiMode, selectedScene, frameData?.backgroundImage, selectedFrameType]);

  const drawFrame = useCallback(
    (results?: any) => {
      const canvas = virtualCanvasRef.current;
      const video = sourceVideoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. 고정 해상도 유지 (AI 중단 방지)
      const targetW = 1280;
      const targetH = 720;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const activeSlotIndex = shots.length;
      const slot = getSlotRect(selectedFrameType, activeSlotIndex);

      // 누끼 모드일 때만 배경/인물 분리 렌더링
      if (results && results.segmentationMask && results.image && isNukkiMode) {
        ctx.clearRect(0, 0, targetW, targetH);

        // 2. 배경 그리기
        // 프레임 이미지가 투명할 경우를 대비해 설정된 배경색(또는 흰색)을 먼저 채움
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, targetW, targetH);

        const sceneId = selectedSceneRef.current?.id || "none";
        const bgImg = sceneImagesRef.current[sceneId];

        ctx.save();
        if (bgImg && bgImg.complete && bgImg.naturalWidth !== 0) {
          if (sceneId === "custom-frame" && selectedFrameType && slot) {
            const isLandscape = selectedFrameType.ratio && selectedFrameType.ratio > 1;
            const designW = selectedFrameType.canvasSize?.width || (isLandscape ? 1920 : 1080);
            const designH = selectedFrameType.canvasSize?.height || (isLandscape ? 1080 : 1920);

            let tempCanvas = (window as any)._nukkiTempCanvas;
            if (!tempCanvas) {
              tempCanvas = document.createElement("canvas");
              (window as any)._nukkiTempCanvas = tempCanvas;
            }
            if (tempCanvas.width !== designW || tempCanvas.height !== designH) {
              tempCanvas.width = designW;
              tempCanvas.height = designH;
            }
            const tCtx = tempCanvas.getContext("2d");
            if (tCtx) {
              tCtx.clearRect(0, 0, designW, designH);
              const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
              const dslRatio = designW / designH;
              let dw, dh, dx, dy;

              // 프레임 배경은 꽉 차게(Object-Cover) 렌더링되어야 함
              if (imgRatio > dslRatio) {
                // 이미지가 더 넓으므로 높이를 맞추고 가로를 자름
                dh = designH;
                dw = dh * imgRatio;
                dx = (designW - dw) / 2;
                dy = 0;
              } else {
                // 이미지가 더 길므로 가로를 맞추고 높이를 자름
                dw = designW;
                dh = dw / imgRatio;
                dx = 0;
                dy = (designH - dh) / 2;
              }
              tCtx.drawImage(bgImg, dx, dy, dw, dh);
            }

            ctx.save();
            if (isMirror) {
              ctx.translate(targetW, 0);
              ctx.scale(-1, 1);
            }
            let visualCenterX = slot.centerX; // 거울 모드여도 배경은 실제 슬롯의 물리적 위치를 기준으로 크롭해야 함

            // 수학적 역산: SlotVideo가 object-cover를 적용할 때 비율이 유지되도록,
            // 슬롯 크기를 기준으로 16:9 비율(targetW/targetH)의 캔버스 영역을 역산하여 크롭합니다.
            const scaleFactor = Math.max(slot.width / targetW, slot.height / targetH);
            const cropW = targetW * scaleFactor;
            const cropH = targetH * scaleFactor;
            const sx = visualCenterX - cropW / 2;
            const sy = slot.centerY - cropH / 2;

            ctx.drawImage(tempCanvas, sx, sy, cropW, cropH, 0, 0, targetW, targetH);
            ctx.restore();
          } else if (sceneId !== "none") {
            // 일반 배경 (Object-Cover)
            ctx.save();
            if (isMirror) { ctx.translate(targetW, 0); ctx.scale(-1, 1); }
            const imgRatio = bgImg.width / bgImg.height;
            const canvasRatio = targetW / targetH;
            let sw, sh, sx, sy;
            if (imgRatio > canvasRatio) {
              sh = bgImg.height; sw = sh * canvasRatio; sx = (bgImg.width - sw) / 2; sy = 0;
            } else {
              sw = bgImg.width; sh = sw / canvasRatio; sx = 0; sy = (bgImg.height - sh) / 2;
            }
            ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, targetW, targetH);
            ctx.restore();
          }
        }
        ctx.restore();

        // 3. 인물 추출 및 합성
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
          // 인물은 항상 고정된 16:9(targetW/H) 캔버스 비율에 맞춰 Object-Cover로 렌더링
          // (그래야 나중에 SlotVideo에서 다시 object-cover될 때 실제 비율이 유지됨)
          const videoW = results.image.width;
          const videoH = results.image.height;
          const videoRatio = videoW / videoH;
          const canvasRatio = targetW / targetH;
          let vsw, vsh, vsx, vsy;
          if (videoRatio > canvasRatio) {
            vsh = videoH;
            vsw = vsh * canvasRatio;
            vsx = (videoW - vsw) / 2;
            vsy = 0;
          } else {
            vsw = videoW;
            vsh = vsw / canvasRatio;
            vsx = 0;
            vsy = (videoH - vsh) / 2;
          }
          offCtx.drawImage(results.image, vsx, vsy, vsw, vsh, 0, 0, targetW, targetH);
          offCtx.globalCompositeOperation = "destination-in";
          offCtx.drawImage(results.segmentationMask, vsx, vsy, vsw, vsh, 0, 0, targetW, targetH);
          offCtx.restore();

          ctx.drawImage(offscreen, 0, 0, targetW, targetH);
        }
      } else {
        // 누끼 비활성 시 일반 영상 출력
        ctx.save();
        if (isMirror) { ctx.translate(targetW, 0); ctx.scale(-1, 1); }
        ctx.drawImage(video, 0, 0, targetW, targetH);
        ctx.restore();
      }
    },
    [isNukkiMode, isMirror, selectedFrameType, shots.length]
  );

  const { isModelLoading, segmentationReady } = useSegmentation({
    isNukkiMode,
    sourceVideoRef,
    onResults: drawFrame,
  });

  useEffect(() => {
    if (showResult && resultCanvasRef.current && shots.length > 0 && selectedFrameType) {
      const canvas = resultCanvasRef.current;
      const drawResult = async () => {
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

        ctx.clearRect(0, 0, outputWidth, outputHeight);
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        const scaleX = outputWidth / totalW;
        const scaleY = outputHeight / totalH;

        // "프레임 없음" 타입인지 확인
        const isFullImageFrame =
          selectedFrameType.category === "none" ||
          selectedFrameType.id?.includes("none") ||
          (selectedFrameType.slots === 1 &&
            selectedFrameType.slotData?.[0] &&
            (selectedFrameType.slotData[0].width * selectedFrameType.slotData[0].height) / (totalW * totalH) > 0.8);

        // "프레임 없음" 타입이거나, 누끼 모드 커스텀 프레임인 경우 슬롯이 오버레이보다 위에 있어야 함
        const isSlotOnTop =
          isFullImageFrame ||
          (isNukkiMode && selectedSceneRef.current?.id === "custom-frame");

        const drawFrameOverlay = async () => {
          // DSL 포맷이면 operations로 스티커를 직접 그리므로 오버레이 스킵
          if (!frameOverlay || selectedFrameType?.operations) return;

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
        };

        // 일반 프레임은 배경 -> 사진 -> 프레임(테두리) 순서
        // 풀 이미지 프레임이거나 누끼 커스텀 프레임이면 프레임(이미지) -> 사진(인물) 순서
        if (isSlotOnTop) {
          await drawFrameOverlay();
        }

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

            const dx = (slotRect.centerX - slotRect.width / 2) * scaleX;
            const dy = (slotRect.centerY - slotRect.height / 2) * scaleY;
            const dw = slotRect.width * scaleX;
            const dh = slotRect.height * scaleY;

            ctx.save();
            ctx.translate(dx + dw / 2, dy + dh / 2);
            if (slotRect.angle) ctx.rotate((slotRect.angle * Math.PI) / 180);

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

        if (!isSlotOnTop) {
          await drawFrameOverlay();
        }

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
        if (selectedFrameType.operations) {
          const textOps = selectedFrameType.operations.filter((op: any) => op.op === "drawText");
          for (const op of textOps) {
            const dx = op.x * scaleX;
            const dy = op.y * scaleY;
            const dw = op.width * scaleX;
            const dh = op.height * scaleY;

            ctx.save();
            ctx.font = `${op.weight || "normal"} ${op.fontSize * scaleX}px ${op.fontFamily || "sans-serif"}`;
            ctx.fillStyle = op.color || "#000000";
            ctx.globalAlpha = op.opacity ?? 1;
            ctx.textAlign = (op.align as CanvasTextAlign) || "center";
            ctx.textBaseline = "middle";
            ctx.translate(dx + dw / 2, dy + dh / 2);
            if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
            ctx.fillText(op.text, 0, 0);
            ctx.restore();
          }

          const pathOps = selectedFrameType.operations.filter((op: any) => op.op === "drawPath");
          for (const op of pathOps) {
            try {
              const dx = op.x * scaleX;
              const dy = op.y * scaleY;
              const dw = op.width * scaleX;
              const dh = op.height * scaleY;

              if (op.imageSource) {
                // 이미지 소스가 있는 경우 (신규 방식): 이미지를 그려서 왜곡을 방지합니다.
                const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                  const i = new Image();
                  i.onload = () => resolve(i);
                  i.onerror = reject;
                  i.src = op.imageSource;
                });

                ctx.save();
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
                ctx.translate(dx + dw / 2, dy + dh / 2);
                if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
                ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
                ctx.restore();
              } else {
                // 이미지 소스가 없는 경우 (하위 호환): 기존 Path2D 방식으로 그립니다.
                ctx.save();
                ctx.globalAlpha = op.opacity ?? 1;
                ctx.translate(dx + dw / 2, dy + dh / 2);
                if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
                
                const scaleXRatio = dw / (op.unscaledWidth || 1);
                const scaleYRatio = dh / (op.unscaledHeight || 1);
                ctx.scale(scaleXRatio, scaleYRatio);
                ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
                
                const p = new Path2D(op.path);
                ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
                ctx.fillStyle = "transparent";
                if (op.globalCompositeOperation === "destination-out") {
                   ctx.strokeStyle = "rgba(0,0,0,1)"; 
                } else {
                   ctx.strokeStyle = op.stroke || "#000000";
                }
                
                ctx.lineWidth = op.strokeWidth / ((scaleXRatio + scaleYRatio) / 2);
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                
                ctx.beginPath();
                ctx.stroke(p);
                ctx.restore();
              }
            } catch (e) {
              console.warn("Path draw failed:", e);
            }
          }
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
        if (op.imageSource) {
          const img = new Image();
          img.onload = () => {
            ctx.save();
            ctx.globalAlpha = op.opacity ?? 1;
            ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
            ctx.translate(op.x + op.width / 2, op.y + op.height / 2);
            if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
            ctx.drawImage(img, -op.width / 2, -op.height / 2, op.width, op.height);
            ctx.restore();
          };
          img.src = op.imageSource;
        } else {
          ctx.save();
          ctx.globalAlpha = op.opacity ?? 1;
          ctx.translate(op.x + op.width / 2, op.y + op.height / 2);
          if (op.rotation) ctx.rotate((op.rotation * Math.PI) / 180);
          
          const scaleXRatio = op.width / (op.unscaledWidth || 1);
          const scaleYRatio = op.height / (op.unscaledHeight || 1);
          ctx.scale(scaleXRatio, scaleYRatio);
          ctx.translate(-(op.pathOffsetX || 0), -(op.pathOffsetY || 0));
          
          const p = new Path2D(op.path);
          ctx.globalCompositeOperation = op.globalCompositeOperation || "source-over";
          ctx.fillStyle = "transparent";
          if (op.globalCompositeOperation === "destination-out") {
             ctx.strokeStyle = "rgba(0,0,0,1)"; 
          } else {
             ctx.strokeStyle = op.stroke || "#000000";
          }
          
          ctx.lineWidth = op.strokeWidth / ((scaleXRatio + scaleYRatio) / 2);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          
          ctx.beginPath();
          ctx.stroke(p);
          ctx.restore();
        }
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

          {selectedFrameType &&
            Array.from({
              length:
                selectedFrameType.slotData && selectedFrameType.slotData.length > 0
                  ? selectedFrameType.slotData.length
                  : Math.max(1, selectedFrameType.slots),
            }).map((_, i) => {
              const slot = getSlotRect(selectedFrameType, i);
              if (!slot) return null;

              const isActive = shots.length === i;
              const hasShot = shots.length > i;

              return (
                <SlotVideo
                  key={i}
                  stream={stream}
                  isMirror={isMirror}
                  isNukkiMode={isNukkiMode}
                  virtualCanvasRef={virtualCanvasRef}
                  slot={slot}
                  frameType={selectedFrameType}
                  shot={hasShot ? shots[i] : undefined}
                  isActive={isActive}
                  selectedScene={selectedScene}
                />
              );
            })}

          {/* {frameOverlay && (
            <div
              className="absolute inset-0 z-30 bg-center bg-contain bg-no-repeat pointer-events-none"
              style={{ backgroundImage: `url(${frameOverlay})` }}
            />
          )} */}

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

            // 컨테이너 실제 너비 기준으로 스케일 계산
            const containerWidth = frameContainerRef.current?.clientWidth || canvasSize.width;
            const scale = containerWidth / canvasSize.width;

            return (
              <div
                key={`text-${i}`}
                className="absolute z-40 pointer-events-none overflow-hidden"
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
