import { useState, useRef, useEffect, useCallback } from "react";
import { FrameType, FrameData } from "../types";
import { getSlotRect } from "../utils/slotUtils";
import { toast } from "sonner";

interface UseCaptureProps {
  selectedFrameType: FrameType | null;
  frameData: FrameData | null;
  isMirror: boolean;
  isNukkiMode: boolean;
  segmentationReady: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  sourceVideoRef: React.RefObject<HTMLVideoElement>;
  timerDuration: number;
  initialShots?: string[];
  initialShowResult?: boolean;
  flashMode: "off" | "on" | "auto";
  stream: MediaStream | null;
  cameraFacing: "user" | "environment";
  zoomLevel?: number;
  hwZoomSupported?: boolean;
}

// 1프레임당 약 33ms로 계산했을 때, 카메라의 자동 노출/밝기(AE)가 주변 광량을 감지하여 
// 피드백 루프를 돌며 센서 이득을 조율하는 데 필요한 최적의 데드타임(최소 3~5프레임 이상)
const FLASH_AE_DELAY = 300; 

// 전면 화면 화이트 오버레이 트랜지션 애니메이션 대기 최적 딜레이
const SCREEN_FLASH_DELAY = 250;

export function useCapture({
  selectedFrameType,
  frameData,
  isMirror,
  isNukkiMode,
  segmentationReady,
  virtualCanvasRef,
  sourceVideoRef,
  timerDuration,
  initialShots = [],
  initialShowResult = false,
  flashMode,
  stream,
  cameraFacing,
  zoomLevel = 1,
  hwZoomSupported = false,
}: UseCaptureProps) {
  const [shots, setShots] = useState<string[]>(initialShots);
  const [pendingShot, setPendingShot] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [showResult, setShowResult] = useState(initialShowResult);
  const [isSaved, setIsSaved] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const shutterSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Pre-load shutter sound
    shutterSoundRef.current = new Audio("/shutter.mp3");

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleCaptureProcess = useCallback((
    source: HTMLVideoElement | HTMLCanvasElement,
  ) => {
    if (pendingShot || !selectedFrameType) return;

    let vw = 1280;
    let vh = 720;

    if (source instanceof HTMLVideoElement) {
      vw = source.videoWidth;
      vh = source.videoHeight;
    } else if (source instanceof HTMLCanvasElement) {
      vw = source.width;
      vh = source.height;
    }

    if (vw === 0 || vh === 0) {
      console.warn("Capture aborted: zero dimensions.");
      return;
    }

    // Play shutter sound
    if (shutterSoundRef.current) {
      shutterSoundRef.current.currentTime = 0;
      shutterSoundRef.current.play().catch(err => console.warn("Shutter sound play failed:", err));
    }

    setIsCapturing(true);

    const canvas = document.createElement("canvas");

    // Calculate target dimensions based on current slot
    const slotRect = getSlotRect(selectedFrameType, shots.length);
    let slotX = 0,
      slotY = 0,
      slotW = vw,
      slotH = vh;
    let targetRatio = vw / vh;

    if (slotRect) {
      const totalW = selectedFrameType.canvasSize?.width || 1080;
      const totalH =
        selectedFrameType.canvasSize?.height ||
        Math.round(1080 * (selectedFrameType.ratio || 1.4));

      slotW = slotRect.width;
      slotH = slotRect.height;
      slotX = slotRect.centerX - slotRect.width / 2;
      slotY = slotRect.centerY - slotRect.height / 2;

      targetRatio = slotW / slotH;
    }

    canvas.width = 1080;
    canvas.height = Math.round(canvas.width / targetRatio);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!isNukkiMode) {
      ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Calculate crop area from source to match targetRatio
    const inputRatio = vw / vh;
    let sw, sh, sx, sy;

    if (inputRatio > targetRatio) {
      sh = vh;
      sw = vh * targetRatio;
      sx = (vw - sw) / 2;
      sy = 0;
    } else {
      sw = vw;
      sh = vw / targetRatio;
      sx = 0;
      sy = (vh - sh) / 2;
    }

    if (isMirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    // Apply software zoom crop if capturing raw video on a device that doesn't support hardware zoom
    if (source instanceof HTMLVideoElement && !hwZoomSupported && zoomLevel > 1) {
      const cropW = sw / zoomLevel;
      const cropH = sh / zoomLevel;
      sx = sx + (sw - cropW) / 2;
      sy = sy + (sh - cropH) / 2;
      sw = cropW;
      sh = cropH;
    }

    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    try {
      const data = canvas.toDataURL(isNukkiMode ? "image/png" : "image/jpeg", 0.9);
      setPendingShot(data);
    } catch (err) {
      console.error("Failed to capture image:", err);
    }

    setTimeout(() => setIsCapturing(false), 300);
  }, [isMirror, frameData?.backgroundColor, pendingShot, selectedFrameType, shots.length, isNukkiMode, zoomLevel, hwZoomSupported]);

  const capturePhoto = useCallback(async () => {
    const hasBg = !!frameData?.backgroundImage;
    const nukkiCanvasReady = isNukkiMode && segmentationReady;
    
    const useVirtualCanvas =
      (nukkiCanvasReady || hasBg) &&
      virtualCanvasRef.current &&
      virtualCanvasRef.current.width > 0;

    const source = useVirtualCanvas
      ? virtualCanvasRef.current
      : sourceVideoRef.current;

    if (!source) {
      console.warn("Capture failed: all sources null.");
      return;
    }

    let track: MediaStreamTrack | null = null;
    let appliedTorch = false;

    const isFlashActive = flashMode === "on" || flashMode === "auto";

    // 1. 후면 카메라(environment)인 경우 -> 하드웨어 플래시만 구동 (화면 반짝임 X)
    if (isFlashActive && cameraFacing === "environment" && stream) {
      track = stream.getVideoTracks()[0];
      try {
        await track.applyConstraints({
          advanced: [{ torch: true }]
        } as MediaTrackConstraints & { advanced?: Array<{ torch?: boolean }> });
        appliedTorch = true;
        // 카메라가 밝기/노출을 조절할 시간을 줍니다.
        await new Promise(resolve => setTimeout(resolve, FLASH_AE_DELAY));
      } catch (e) {
        console.warn("Torch failed:", e);
        toast("후면 플래시를 켤 수 없습니다", {
          description: "기기가 지원하지 않거나 다른 권한 제약이 있을 수 있어요 🥲",
        });
      }
    }

    // 2. 전면 카메라(user)인 경우 -> 화면 반짝임(Screen Flash)만 구동 (하드웨어 플래시 X)
    if (isFlashActive && cameraFacing === "user") {
      setShowFlash(true);
      await new Promise(resolve => setTimeout(resolve, SCREEN_FLASH_DELAY));
    }

    handleCaptureProcess(source);

    // 촬영이 끝난 후 플래시 원상복구
    if (appliedTorch && track && cameraFacing === "environment") {
      setTimeout(() => {
        try {
          track!.applyConstraints({
            advanced: [{ torch: false }]
          } as MediaTrackConstraints & { advanced?: Array<{ torch?: boolean }> });
        } catch (e) {}
      }, 100);
    } else if (isFlashActive && cameraFacing === "user") {
      setShowFlash(false);
    }

  }, [frameData?.backgroundImage, handleCaptureProcess, isNukkiMode, segmentationReady, sourceVideoRef, virtualCanvasRef, stream, flashMode, cameraFacing]);

  const handleCaptureClick = useCallback(() => {
    if (!selectedFrameType || countdown !== null || pendingShot) return;

    if (timerDuration === 0) {
      capturePhoto();
      return;
    }

    let count = timerDuration;
    setCountdown(count);

    if (timerRef.current) clearInterval(timerRef.current);

    // 정밀 촬영 실행 타이머 (애니메이션과 싱크 맞춤)
    const captureTimeout = setTimeout(() => {
      setCountdown(null);
      capturePhoto();
    }, timerDuration * 1000);

    // UI 숫자 업데이트용 타이머
    timerRef.current = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdown(count);
      } else {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, 1000);

    // 클린업을 위해 captureTimeout도 관리할 수 있지만, 여기서는 간단히 처리
  }, [capturePhoto, countdown, pendingShot, selectedFrameType, timerDuration]);

  const confirmShot = useCallback(() => {
    if (pendingShot && selectedFrameType) {
      const newShots = [...shots, pendingShot];
      setShots(newShots);

      const targetSlots = Math.max(1, selectedFrameType.slots);
      if (newShots.length >= targetSlots) {
        // 마지막 사진인 경우: 결과 화면을 즉시 띄우고 리뷰 데이터는 약간 뒤에 지워 깜빡임 방지
        setShowResult(true);
        setTimeout(() => setPendingShot(null), 300);
      } else {
        // 아직 찍을 사진이 남은 경우: 즉시 리뷰를 닫고 다음 촬영 준비
        setPendingShot(null);
      }
    }
  }, [pendingShot, selectedFrameType, shots]);

  const retakeShot = useCallback(() => {
    setPendingShot(null);
  }, []);

  const resetCapture = useCallback(() => {
    setShots([]);
    setPendingShot(null);
    setShowResult(false);
    setIsSaved(false);
    setCountdown(null);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  return {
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
  };
}
