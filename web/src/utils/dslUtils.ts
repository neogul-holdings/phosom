/**
 * DSL에서 프레임 메타데이터를 안전하게 추출하는 유틸리티
 */
export function extractMetadataFromDsl(dsl: any) {
  const operations = dsl?.operations || [];
  
  const createCanvasOp = operations.find((op: any) => op.op === "createCanvas");
  const cameraOps = operations.filter((op: any) => op.op === "takeCamera");
  
  const width = createCanvasOp?.width || 1080;
  const height = createCanvasOp?.height || 1920;
  
  return {
    slotsCount: cameraOps.length,
    slotData: cameraOps
      .sort((a: any, b: any) => (a.slot || 0) - (b.slot || 0))
      .map((op: any) => ({
        centerX: (op.x || 0) + (op.width || 0) / 2,
        centerY: (op.y || 0) + (op.height || 0) / 2,
        width: op.width || 0,
        height: op.height || 0,
        angle: op.rotation || 0,
        rx: op.borderRadius || 0,
      })),
    canvasSize: { width, height },
    ratio: height / width,
    operations: operations
  };
}
