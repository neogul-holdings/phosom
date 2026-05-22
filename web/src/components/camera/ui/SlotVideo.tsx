import React, { useEffect, useRef } from "react";
import { NukkiPreview } from "./NukkiPreview";
import { getFrameCanvasSize } from "../utils/frameLayoutUtils";

export const SlotVideo = ({
  stream,
  isMirror,
  isNukkiMode,
  virtualCanvasRef,
  slot,
  frameType,
  shot,
  isActive,
  zIndex,
  softwareZoom = 1,
  hwZoomSupported = false,
}: {
  stream: MediaStream | null;
  isMirror: boolean;
  isNukkiMode: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot: any;
  frameType: any;
  shot?: string;
  isActive?: boolean;
  zIndex?: number;
  softwareZoom?: number;
  hwZoomSupported?: boolean;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // 현재 촬영 중인 슬롯이고 스트림이 있을 때만 비디오 재생
    if (videoRef.current && stream && isActive && !isNukkiMode) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch((e) => {
        if (e.name !== "AbortError") console.error("Slot video play error:", e);
      });
    } else if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream, isNukkiMode, isActive, shot]);

  if (!slot) return null;

  // 캔버스 크기 기준으로 픽셀 좌표를 퍼센트로 변환
  const { width: canvasW, height: canvasH } = getFrameCanvasSize(frameType);
  const leftPct = ((slot.centerX - slot.width / 2) / canvasW) * 100;
  const topPct = ((slot.centerY - slot.height / 2) / canvasH) * 100;
  const widthPct = (slot.width / canvasW) * 100;
  const heightPct = (slot.height / canvasH) * 100;

  // 누끼 모드일 때는 슬롯 안에서 직접 렌더링하기 때문에 디자인 오버레이보다 위(z-40)에 있어야 합니다.
  const isSlotOnTop = isNukkiMode;

  return (
    <div
      className={`absolute overflow-hidden ${isNukkiMode ? "bg-transparent" : "bg-[#2A2A2A]"}`}
      style={{
        zIndex: zIndex ?? (isSlotOnTop ? 40 : 10),
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: `${widthPct}%`,
        height: `${heightPct}%`,
        transform: `rotate(${slot.angle || 0}deg)`,
        transformOrigin: "center",
        borderRadius: slot.shape === "circle" || slot.rx === 9999 ? "50%" : `${slot.rx || 0}px`,
      }}
    >
      {/* 이미 촬영된 사진이 있으면 사진 표시 */}
      {shot ? (
        <img src={shot} className="w-full h-full object-cover" alt="captured shot" />
      ) : isActive ? (
        // 현재 촬영 순서인 슬롯만 카메라 노출
        isNukkiMode ? (
          <NukkiPreview
            virtualCanvasRef={virtualCanvasRef}
            slot={slot}
            frameType={frameType}
            isMirror={isMirror}
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover pointer-events-none"
            style={{
              // 하드웨어 줌 지원시: 스트림이 이미 줌됨 → CSS scale 불필요
              // 소프트웨어 줌이고 zoom > 1일 때만 scale 적용
              transform: (!hwZoomSupported && softwareZoom > 1)
                ? `scaleX(${isMirror ? -softwareZoom : softwareZoom}) scaleY(${softwareZoom})`
                : isMirror ? "scaleX(-1)" : "none",
              transformOrigin: "center",
              transition: "transform 0.15s ease-out",
            }}
          />
        )
      ) : (
        // 대기 중인 슬롯은 빈 상태
        <div className="w-full h-full flex items-center justify-center text-white/20 text-xs">
          대기 중
        </div>
      )}
    </div>
  );
};
