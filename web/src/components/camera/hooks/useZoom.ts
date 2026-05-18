import { useState, useCallback, useEffect, useRef } from "react";

export type ZoomLevel = { label: string; value: number };

// Android 하드웨어 줌 가능 여부 확인 및 지원 배율 목록 결정
async function detectZoomCapability(stream: MediaStream | null): Promise<{
  hwSupported: boolean;
  min: number;
  max: number;
}> {
  if (!stream) return { hwSupported: false, min: 1, max: 1 };
  const track = stream.getVideoTracks()[0];
  if (!track) return { hwSupported: false, min: 1, max: 1 };

  try {
    const caps = track.getCapabilities() as any;
    if (caps?.zoom && typeof caps.zoom.min === "number" && typeof caps.zoom.max === "number") {
      return { hwSupported: true, min: caps.zoom.min, max: caps.zoom.max };
    }
  } catch {
    // getCapabilities 미지원 기기
  }
  return { hwSupported: false, min: 1, max: 1 };
}

// 지원 배율 범위에 맞춰 표시할 줌 버튼 목록 결정
function buildZoomLevels(hwSupported: boolean, min: number, max: number): ZoomLevel[] {
  const candidates: ZoomLevel[] = [
    { label: "0.6×", value: 0.6 },
    { label: "1×", value: 1 },
    { label: "2×", value: 2 },
    { label: "3×", value: 3 },
  ];

  if (!hwSupported) {
    // 소프트웨어 줌은 1× 이상만 (0.6× 는 CSS scale로 구현 불가 — 슬롯 축소 문제)
    return candidates.filter((z) => z.value >= 1);
  }

  // 기기가 지원하는 범위만 필터링 (0.6×는 hw 지원 기기면 항상 포함)
  return candidates.filter((z) =>
    z.value === 0.6 || (z.value >= min && z.value <= max)
  );
}

export function useZoom(stream: MediaStream | null) {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [zoomLevels, setZoomLevels] = useState<ZoomLevel[]>([
    { label: "0.6×", value: 0.6 },
    { label: "1×", value: 1 },
    { label: "2×", value: 2 },
    { label: "3×", value: 3 },
  ]);
  const [hwZoomSupported, setHwZoomSupported] = useState(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  // 스트림이 바뀌면 줌 능력 재감지
  useEffect(() => {
    if (!stream) return;
    void detectZoomCapability(stream).then(({ hwSupported, min, max }) => {
      setHwZoomSupported(hwSupported);
      setZoomLevels(buildZoomLevels(hwSupported, min, max));
      // 현재 줌값이 지원 범위를 벗어나면 기본값으로 리셋
      setZoomLevel(1);
    });
  }, [stream]);

  // 실제 줌 적용 (하드웨어 or 소프트웨어)
  const applyZoom = useCallback(async (value: number, currentStream: MediaStream | null) => {
    if (!currentStream) return;
    const track = currentStream.getVideoTracks()[0];
    if (!track) return;

    try {
      const caps = track.getCapabilities() as any;
      if (caps?.zoom) {
        const clamped = Math.max(caps.zoom.min ?? 1, Math.min(caps.zoom.max ?? value, value));
        await (track as any).applyConstraints({ advanced: [{ zoom: clamped }] });
        return;
      }
    } catch {
      // 하드웨어 줌 실패 시 소프트웨어 줌으로 fallback
    }
  }, []);

  const changeZoom = useCallback(
    (value: number) => {
      setZoomLevel(value);
      void applyZoom(value, stream);
    },
    [stream, applyZoom]
  );

  // 핀치 줌 이벤트 핸들러
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoomLevel;
    }
  }, [zoomLevel]);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length !== 2 || pinchStartDistRef.current === null) return;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / pinchStartDistRef.current;
      const raw = pinchStartZoomRef.current * scale;
      const clamped = Math.max(0.6, Math.min(3, raw));
      setZoomLevel(clamped);
      void applyZoom(clamped, stream);
    },
    [stream, applyZoom]
  );

  const handleTouchEnd = useCallback(() => {
    pinchStartDistRef.current = null;
  }, []);

  return {
    zoomLevel,
    zoomLevels,
    hwZoomSupported,
    changeZoom,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
