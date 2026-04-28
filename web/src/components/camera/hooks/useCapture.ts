import { useState, useRef, useEffect, useCallback } from "react";
import { FrameType, FrameData } from "../types";

interface UseCaptureProps {
  selectedFrameType: FrameType | null;
  frameData: FrameData | null;
  cameraFacing: "user" | "environment";
  isNukkiMode: boolean;
  segmentationReady: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  sourceVideoRef: React.RefObject<HTMLVideoElement>;
  activeSlot: any;
}

export function useCapture({
  selectedFrameType,
  frameData,
  cameraFacing,
  isNukkiMode,
  segmentationReady,
  virtualCanvasRef,
  sourceVideoRef,
  activeSlot,
}: UseCaptureProps) {
  const [shots, setShots] = useState<string[]>([]);
  const [pendingShot, setPendingShot] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showFlash, setShowFlash] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up timer on unmount
  useEffect(() => {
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

    // Trigger shutter flash
    setShowFlash(true);
    setTimeout(() => setShowFlash(false), 150);
    setIsCapturing(true);

    const canvas = document.createElement("canvas");

    // Calculate target dimensions based on current slot
    const currentActiveSlot = activeSlot;
    let slotX = 0,
      slotY = 0,
      slotW = vw,
      slotH = vh;
    let targetRatio = vw / vh;

    if (currentActiveSlot) {
      const totalW = selectedFrameType.canvasSize?.width || 1080;
      const totalH =
        selectedFrameType.canvasSize?.height ||
        Math.round(1080 * (selectedFrameType.ratio || 1.4));

      const isDefault = !!currentActiveSlot.isDefault;

      slotW = isDefault
        ? currentActiveSlot.width * totalW
        : currentActiveSlot.width;
      slotH = isDefault
        ? currentActiveSlot.height * totalH
        : currentActiveSlot.height;
      slotX = isDefault
        ? (currentActiveSlot.left - currentActiveSlot.width / 2) * totalW
        : currentActiveSlot.left - currentActiveSlot.width / 2;
      slotY = isDefault
        ? (currentActiveSlot.top - currentActiveSlot.height / 2) * totalH
        : currentActiveSlot.top - currentActiveSlot.height / 2;

      targetRatio = slotW / slotH;
    }

    canvas.width = 1080;
    canvas.height = Math.round(canvas.width / targetRatio);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (source instanceof HTMLCanvasElement) {
      let srcX = slotX,
        srcY = slotY,
        srcW = slotW,
        srcH = slotH;
      if (
        currentActiveSlot &&
        !currentActiveSlot.isDefault &&
        selectedFrameType?.canvasSize
      ) {
        const sx2 = source.width / selectedFrameType.canvasSize.width;
        const sy2 = source.height / selectedFrameType.canvasSize.height;
        srcX = slotX * sx2;
        srcY = slotY * sy2;
        srcW = slotW * sx2;
        srcH = slotH * sy2;
      }
      ctx.drawImage(
        source,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    } else {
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

      if (cameraFacing === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    }

    try {
      const data = canvas.toDataURL("image/jpeg", 0.9);
      setPendingShot(data);
    } catch (err) {
      console.error("Failed to capture image:", err);
    }

    setTimeout(() => setIsCapturing(false), 300);
  }, [activeSlot, cameraFacing, frameData?.backgroundColor, pendingShot, selectedFrameType]);

  const capturePhoto = useCallback(() => {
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

    handleCaptureProcess(source);
  }, [frameData?.backgroundImage, handleCaptureProcess, isNukkiMode, segmentationReady, sourceVideoRef, virtualCanvasRef]);

  const handleCaptureClick = useCallback(() => {
    if (!selectedFrameType || countdown !== null || pendingShot) return;

    let count = 3;
    setCountdown(count);

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      count -= 1;
      if (count >= 0) {
        setCountdown(count > 0 ? count : null);
        if (count === 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          capturePhoto();
        }
      }
    }, 1000);
  }, [capturePhoto, countdown, pendingShot, selectedFrameType]);

  const confirmShot = useCallback(() => {
    if (pendingShot && selectedFrameType) {
      const newShots = [...shots, pendingShot];
      setShots(newShots);
      setPendingShot(null);

      const targetSlots = Math.max(1, selectedFrameType.slots);
      if (newShots.length >= targetSlots) {
        setTimeout(() => setShowResult(true), 500);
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
