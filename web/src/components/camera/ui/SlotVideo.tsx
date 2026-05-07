import React, { useEffect, useRef } from "react";
import { NukkiPreview } from "./NukkiPreview";

export const SlotVideo = ({
  stream,
  isMirror,
  isNukkiMode,
  virtualCanvasRef,
  slot,
  frameType,
  shot,
  isActive,
  selectedScene,
  zIndex,
}: {
  stream: MediaStream | null;
  isMirror: boolean;
  isNukkiMode: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot: any;
  frameType: any;
  shot?: string;
  isActive?: boolean;
  selectedScene?: any;
  zIndex?: number;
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
  }, [stream, isNukkiMode, isActive]);

  if (!slot) return null;

  // 캔버스 크기 기준으로 픽셀 좌표를 퍼센트로 변환
  const canvasW = frameType?.canvasSize?.width || 1080;
  const canvasH = frameType?.canvasSize?.height || Math.round(1080 * (frameType?.ratio || 1.4));
  const leftPct = ((slot.centerX - slot.width / 2) / canvasW) * 100;
  const topPct = ((slot.centerY - slot.height / 2) / canvasH) * 100;
  const widthPct = (slot.width / canvasW) * 100;
  const heightPct = (slot.height / canvasH) * 100;

  // 누끼 모드이면서 배경을 '내가 만든 프레임'으로 선택한 경우, 
  // 슬롯 안에서 배경을 직접 그리기 때문에 디자인 오버레이보다 위(z-40)에 있어야 합니다.
  const isSlotOnTop = isNukkiMode && selectedScene?.id === "custom-frame";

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
        borderRadius: `${slot.rx || 0}px`,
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
              transform: isMirror ? "scaleX(-1)" : "none",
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
