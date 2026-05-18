import type { CSSProperties } from "react";
import type { FrameType } from "../types";

/** DSL createCanvas 기준 논리 캔버스 크기 (슬롯·스티커 % 좌표의 분모). */
export function getFrameCanvasSize(
  frameType: Pick<FrameType, "canvasSize" | "ratio"> | null | undefined,
): { width: number; height: number } {
  const w = frameType?.canvasSize?.width;
  const h = frameType?.canvasSize?.height;
  if (w && h && w > 0 && h > 0) {
    return { width: w, height: h };
  }
  const ratio = frameType?.ratio ?? 1.4; // height / width
  return { width: 1080, height: Math.round(1080 * ratio) };
}

export function getFrameAspectRatio(
  frameType: Pick<FrameType, "canvasSize" | "ratio"> | null | undefined,
): number {
  const { width, height } = getFrameCanvasSize(frameType);
  return width / height;
}

export type FrameContainerLayoutOptions = {
  /** 기기 UI 가로 모드(촬영 화면과 동일한 maxW/maxH 분기) */
  isLandscapeUI?: boolean;
  maxWidthPortrait?: string;
  maxHeightPortrait?: string;
  maxWidthLandscape?: string;
  maxHeightLandscape?: string;
};

/**
 * 촬영·확인 화면 프레임 박스 — width/height를 동시에 min()으로 맞춰 종횡비 왜곡을 방지합니다.
 */
export function getFrameContainerStyle(
  frameType: Pick<FrameType, "canvasSize" | "ratio"> | null | undefined,
  options: FrameContainerLayoutOptions = {},
): CSSProperties {
  const ratioVal = getFrameAspectRatio(frameType);
  const isLandscapeUI = options.isLandscapeUI ?? false;
  const maxW = isLandscapeUI
    ? (options.maxWidthLandscape ?? "70vh")
    : (options.maxWidthPortrait ?? "90vw");
  const maxH = isLandscapeUI
    ? (options.maxHeightLandscape ?? "85vh")
    : (options.maxHeightPortrait ??
      "calc(75vh - 7.5rem - env(safe-area-inset-bottom, 0px))");

  return {
    containerType: "inline-size",
    width: `min(${maxW}, calc(${maxH} * ${ratioVal}))`,
    height: `min(${maxH}, calc(${maxW} / ${ratioVal}))`,
  };
}
