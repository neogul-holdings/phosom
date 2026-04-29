import { useState, useCallback, useEffect, RefObject } from "react";
import { FrameType } from "../types";

interface UseCameraProps {
  selectedFrameType: FrameType | null;
}

export function useCamera({ selectedFrameType }: UseCameraProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  // 가로 프레임이고 모바일 기기일 때 가로 모드 전환 유도
  const isFrameLandscape = selectedFrameType
    ? selectedFrameType.ratio
      ? selectedFrameType.ratio < 1
      : selectedFrameType.canvasSize
        ? selectedFrameType.canvasSize.width >
          selectedFrameType.canvasSize.height
        : false
    : false;

  const isMobile = typeof window !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const isPortrait =
    typeof window !== "undefined" && window.innerHeight > window.innerWidth;
  // 모바일이면서 세로 방향일 때만 가로 모드 유도
  const needsLandscape = isFrameLandscape && isMobile && isPortrait;

  const startCamera = useCallback(async () => {
    try {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: cameraFacing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      setStream(newStream);
      setCameraError(null);
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError("카메라를 불러올 수 없습니다. 권한을 확인해주세요.");
    }
  }, [cameraFacing, stream]);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  }, [stream]);

  const toggleCamera = useCallback(() => {
    setCameraFacing((prev) => (prev === "user" ? "environment" : "user"));
  }, []);

  // 초기 렌더링 시 카메라 시작 및 언마운트 시 종료
  useEffect(() => {
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraFacing]);

  return {
    stream,
    cameraFacing,
    cameraError,
    startCamera,
    stopCamera,
    toggleCamera,
    needsLandscape,
    isFrameLandscape,
  };
}
