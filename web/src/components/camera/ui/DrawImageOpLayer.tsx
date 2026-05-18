"use client";

/**
 * drawImage 오퍼레이션 — 최종 canvas 합성과 동일하게
 * bbox(%) + 중심 회전 + 내부 object-contain.
 */
export function DrawImageOpLayer({
  op,
  canvasSize,
  zIndex,
}: {
  op: {
    x: number;
    y: number;
    width: number;
    height: number;
    source?: string;
    image_url?: string;
    angle?: number;
    rotation?: number;
    opacity?: number;
  };
  canvasSize: { width: number; height: number };
  zIndex: number;
}) {
  const src = op.source || op.image_url;
  if (!src) return null;

  const rot = op.angle ?? op.rotation ?? 0;

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        zIndex,
        left: `${(op.x / canvasSize.width) * 100}%`,
        top: `${(op.y / canvasSize.height) * 100}%`,
        width: `${(op.width / canvasSize.width) * 100}%`,
        height: `${(op.height / canvasSize.height) * 100}%`,
        transform: rot ? `rotate(${rot}deg)` : undefined,
        transformOrigin: "center",
        opacity: op.opacity ?? 1,
      }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="block h-full w-full object-contain object-center"
      />
    </div>
  );
}
