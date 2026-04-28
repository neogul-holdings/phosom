import React, { useEffect, useRef } from "react";
import { NukkiPreview } from "./NukkiPreview";

export const SlotVideo = ({
  stream,
  isMirror,
  isNukkiMode,
  virtualCanvasRef,
  slot,
  frameType,
}: {
  stream: MediaStream | null;
  isMirror: boolean;
  isNukkiMode: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot: any;
  frameType: any;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream && !isNukkiMode) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch((e) => {
        if (e.name !== "AbortError") console.error("Slot video play error:", e);
      });
    }
  }, [stream, isNukkiMode]);

  if (isNukkiMode) {
    return (
      <NukkiPreview
        virtualCanvasRef={virtualCanvasRef}
        slot={slot}
        frameType={frameType}
        isMirror={isMirror}
      />
    );
  }

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-cover relative pointer-events-none"
      style={{
        transform: isMirror ? "scaleX(-1)" : "none",
      }}
    />
  );
};
