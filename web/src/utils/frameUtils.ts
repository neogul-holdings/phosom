/**
 * 서버 응답의 recipeJson을 파싱해 슬롯 레이아웃 정보를 복원한다.
 * recipeJson은 fabric.js 캔버스 JSON으로, 슬롯 객체(name: "slot-*")의
 * 위치/크기와 저장 당시 캔버스 크기(_canvasWidth, _canvasHeight)를 포함한다.
 */
export const parseFrameType = (frame: any) => {
  try {
    if (frame.recipeJson) {
      const recipe = JSON.parse(frame.recipeJson);
      const canvasW: number = recipe._canvasWidth || 1080;
      const canvasH: number = recipe._canvasHeight || Math.round(1080 * 1.4);
      const slotObjects = (recipe.objects || []).filter(
        (o: any) => o.name?.startsWith('slot') && !o.name?.includes('label')
      );

      if (slotObjects.length > 0) {
        // top → left 기준 정렬: 위→아래, 왼→오른쪽 순서(읽기 순서) 보장
        const sorted = [...slotObjects].sort((a: any, b: any) => {
          const topDiff = (a.top ?? 0) - (b.top ?? 0);
          return Math.abs(topDiff) > 5 ? topDiff : (a.left ?? 0) - (b.left ?? 0);
        });

        const slotsData = sorted.map((o: any) => ({
          // fabric에서 originX: "center"이면 left/top이 중심 좌표임
          left: o.left,
          top: o.top,
          width: (o.width ?? 0) * (o.scaleX ?? 1),
          height: (o.height ?? 0) * (o.scaleY ?? 1),
          rx: o.rx || 0,
          ry: o.ry || 0,
          angle: o.angle || 0,
        }));

        return {
          id: `custom-${frame.shareId || frame.id}`,
          name: frame.title || frame.name || '프레임',
          slots: slotsData.length,
          slotData: slotsData,
          canvasSize: { width: canvasW, height: canvasH },
          ratio: canvasH / canvasW,
          category: 'custom',
        };
      }
    }
  } catch (e) {
    console.error('[parseFrameType] recipeJson 파싱 실패:', e);
  }

  // recipeJson 없거나 슬롯 정보가 없으면 기본값 사용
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
