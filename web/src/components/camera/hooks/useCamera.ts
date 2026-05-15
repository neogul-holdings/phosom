import { useState, useCallback, useEffect, useRef } from "react";
import { FrameType } from "../types";

interface UseCameraProps {
  selectedFrameType: FrameType | null;
}

export function useCamera({ selectedFrameType }: UseCameraProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraFacingRef = useRef<"user" | "environment">("user");

  useEffect(() => {
    cameraFacingRef.current = cameraFacing;
  }, [cameraFacing]);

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

  // 기기를 돌리지 않아도 가로 프레임이면 UI는 가로로 보여줄 것이므로,
  // 화면을 가리는 강제 오버레이(needsLandscape)는 이제 사용하지 않습니다.
  const needsLandscape = false;

  const acquireStream = useCallback(async (facing: "user" | "environment") => {
    try {
      const prev = streamRef.current;
      if (prev) {
        prev.getTracks().forEach((track) => track.stop());
      }
      streamRef.current = null;

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = newStream;
      setStream(newStream);
      setCameraError(null);
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError("카메라를 불러올 수 없습니다. 권한을 확인해주세요.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    const s = streamRef.current;
    if (s) {
      s.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStream(null);
    }
  }, []);

  /** 에러 화면 재시도 등: 현재 전/후면 설정으로 다시 연결 */
  const startCamera = useCallback(() => {
    void acquireStream(cameraFacingRef.current);
  }, [acquireStream]);

  /** 전면/후면 전환: 클릭 스택에서 바로 getUserMedia 호출 (모바일 브라우저 제스처 이슈 완화) */
  const toggleCamera = useCallback(() => {
    const next = cameraFacingRef.current === "user" ? "environment" : "user";
    cameraFacingRef.current = next;
    setCameraFacing(next);
    void acquireStream(next);
  }, [acquireStream]);

  // 최초 마운트 시에만 effect로 카메라 시작; 전/후면 전환은 toggleCamera에서 처리
  useEffect(() => {
    void acquireStream("user");
    return () => {
      const s = streamRef.current;
      if (s) {
        s.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setStream(null);
    };
  }, [acquireStream]);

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
