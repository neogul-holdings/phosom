const DEFAULT_FRAME_BACKGROUND = "#FFFFFF";

/**
 * API/목록용 프레임 객체에서 촬영 UI용 배경색(hex 등)을 뽑습니다.
 * 우선순위: 객체의 backgroundColor → recipeJson 루트(canvasBackground 등) → createCanvas.background
 */
export function extractBackgroundFromFrame(frame: any): string {
  if (!frame) return DEFAULT_FRAME_BACKGROUND;
  if (typeof frame.backgroundColor === "string" && frame.backgroundColor.trim() !== "") {
    return frame.backgroundColor.trim();
  }
  const raw = frame.recipeJson;
  if (!raw) return DEFAULT_FRAME_BACKGROUND;
  try {
    const recipe = typeof raw === "string" ? JSON.parse(raw) : raw;
    const rootBg =
      recipe.canvasBackground ?? recipe.frameBackground ?? recipe.backgroundColor;
    if (typeof rootBg === "string" && rootBg.trim() !== "") {
      return rootBg.trim();
    }
    const ops = recipe.operations;
    if (Array.isArray(ops)) {
      const canvasOp = ops.find((o: any) => o.op === "createCanvas");
      const fromOp = canvasOp?.background ?? canvasOp?.backgroundColor;
      if (typeof fromOp === "string" && fromOp.trim() !== "") {
        return fromOp.trim();
      }
    }
  } catch {
    // 파싱 실패 시 기본값
  }
  return DEFAULT_FRAME_BACKGROUND;
}

export const parseFrameType = (frame: any) => {
  try {
    if (frame.recipeJson) {
      const recipe = JSON.parse(frame.recipeJson);

      // DSL 포맷 (operations 배열)
      if (recipe.operations) {
        const canvasOp = recipe.operations.find((op: any) => op.op === "createCanvas");
        const cameraOps = recipe.operations
          .filter((op: any) => op.op === "takeCamera")
          .sort((a: any, b: any) => a.slot - b.slot);

        if (cameraOps.length > 0) {
          const canvasW = canvasOp?.width || 1080;
          const canvasH = canvasOp?.height || 1920;

          return {
            id: `custom-${frame.shareId || frame.id}`,
            name: frame.title || frame.name || '프레임',
            slots: cameraOps.length,
            slotData: cameraOps.map((op: any) => ({
              centerX: op.x + op.width / 2,
              centerY: op.y + op.height / 2,
              width: op.width,
              height: op.height,
              angle: op.rotation || 0,
              rx: op.borderRadius || 0,
            })),
            canvasSize: { width: canvasW, height: canvasH },
            ratio: canvasH / canvasW,
            category: 'custom',
            operations: recipe.operations,  // CameraView에서 스티커 렌더링에 필요
          };
        }
      }

      // Fabric 포맷 (기존 코드 유지)
      const canvasW: number = recipe._canvasWidth || 1080;
      const canvasH: number = recipe._canvasHeight || Math.round(1080 * 1.4);
      const slotObjects = (recipe.objects || []).filter(
        (o: any) => o.name?.startsWith('slot') && !o.name?.includes('label')
      );

      if (slotObjects.length > 0) {
        const sorted = [...slotObjects].sort((a: any, b: any) => {
          const topDiff = (a.top ?? 0) - (b.top ?? 0);
          return Math.abs(topDiff) > 5 ? topDiff : (a.left ?? 0) - (b.left ?? 0);
        });

        return {
          id: `custom-${frame.shareId || frame.id}`,
          name: frame.title || frame.name || '프레임',
          slots: sorted.length,
          slotData: sorted.map((o: any) => ({
            left: o.left,
            top: o.top,
            width: (o.width ?? 0) * (o.scaleX ?? 1),
            height: (o.height ?? 0) * (o.scaleY ?? 1),
            rx: o.rx || 0,
            ry: o.ry || 0,
            angle: o.angle || 0,
          })),
          canvasSize: { width: canvasW, height: canvasH },
          ratio: canvasH / canvasW,
          category: 'custom',
        };
      }
    }
  } catch (e) {
    console.error('[parseFrameType] recipeJson 파싱 실패:', e);
  }

  return {
    id: 'polaroid-standard',
    name: frame.title || frame.name || '프레임',
    ratio: 1.2,
    slots: 1,
    paddingX: 0.08,
    paddingY: 0.08,
    footer: 0.22,
    category: 'polaroid',
  };
};