import { FrameType } from "../types";

export interface SlotRect {
  centerX: number; // in pixels
  centerY: number; // in pixels
  width: number;   // in pixels
  height: number;  // in pixels
  angle: number;   // in degrees
  rx: number;      // border radius in pixels
}

/**
 * 프레임의 인덱스에 해당하는 슬롯의 픽셀 단위 절대 좌표와 크기를 반환합니다.
 * centerX와 centerY는 슬롯의 중심 좌표입니다.
 */
export function getSlotRect(frameType: FrameType | null, index: number): SlotRect | null {
  if (!frameType) return null;
  const hasSlotData = frameType.slotData && frameType.slotData.length > 0;
  const totalSlots = hasSlotData ? frameType.slotData!.length : Math.max(1, frameType.slots || 1);

  if (index >= totalSlots) return null;

  const totalW = frameType.canvasSize?.width || 1080;
  const totalH = frameType.canvasSize?.height || Math.round(1080 * (frameType.ratio || 1.4));

  if (hasSlotData) {
    const sd = frameType.slotData![index];
    return {
      centerX: sd.centerX ?? sd.left,
      centerY: sd.centerY ?? sd.top,
      width: sd.width,
      height: sd.height,
      angle: sd.angle || 0,
      rx: sd.rx || 0,
    };
  }

  // Default layout (relative 0-1)
  const px = frameType.paddingX ?? 0.06;
  const py = frameType.paddingY ?? 0.06;
  const gap = frameType.gap ?? 0.06;
  const footer = frameType.footer ?? 0.15;

  const slotHeightRel = (1 - py - footer - (totalSlots - 1) * gap) / totalSlots;
  const slotWidthRel = 1 - 2 * px;

  const leftRel = 0.5;
  const topRel = py + index * (slotHeightRel + gap) + slotHeightRel / 2;

  return {
    centerX: leftRel * totalW,
    centerY: topRel * totalH,
    width: slotWidthRel * totalW,
    height: slotHeightRel * totalH,
    angle: 0,
    rx: 0, // default border radius (let UI handle styling)
  };
}
