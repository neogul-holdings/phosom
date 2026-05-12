import type { Canvas } from "fabric";

function isSlotGroup(o: unknown): o is { name: string; getObjects: () => unknown[]; setCoords?: () => void } {
  const g = o as { name?: string; getObjects?: () => unknown[] };
  return Boolean(
    g?.name?.startsWith("slot") &&
      !g.name.includes("label") &&
      typeof g.getObjects === "function",
  );
}

/** 캔버스 객체 스택 순서(= 저장 시 takeCamera 촬영 순서)에 맞춰 슬롯 라벨을 `사진 슬롯 1`, `사진 슬롯 2`, … 로 갱신합니다. */
export function refreshSlotCaptureLabels(canvas: Canvas | null) {
  if (!canvas) return;
  const slotGroups = canvas.getObjects().filter(isSlotGroup);
  slotGroups.forEach((group, idx) => {
    const items = group.getObjects();
    const label = items[2] as { set?: (props: { text: string }) => void } | undefined;
    if (label && typeof label.set === "function") {
      label.set({ text: `사진 슬롯 ${idx + 1}` });
    }
    group.setCoords?.();
  });
  canvas.requestRenderAll();
}
