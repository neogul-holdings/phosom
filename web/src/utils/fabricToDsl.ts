export function fabricCanvasToDsl(canvas: any, meta: { name: string }): object {
    const TARGET_WIDTH = 1080;
    const scaleX = TARGET_WIDTH / canvas.width;
    const scaleY = TARGET_WIDTH / canvas.width; // 비율 유지

    const objects = canvas.getObjects();
    const operations: any[] = [];
    const pathOperations: any[] = [];

    operations.push({
        op: "createCanvas",
        id: "canvas",
        width: TARGET_WIDTH,
        height: Math.round(canvas.height * scaleY),
        background: canvas.backgroundColor || "#ffffff",
    });

    for (let i = 0; i < objects.length; i++) {
        const obj = objects[i];
        const name = (obj as any).name || "";
        const base = {
            x: parseFloat(((obj.left - obj.getScaledWidth() / 2) * scaleX).toFixed(2)),
            y: parseFloat(((obj.top - obj.getScaledHeight() / 2) * scaleY).toFixed(2)),
            width: parseFloat((obj.getScaledWidth() * scaleX).toFixed(2)),
            height: parseFloat((obj.getScaledHeight() * scaleY).toFixed(2)),
            rotation: parseFloat((obj.angle || 0).toFixed(2)),
        };

        if (name.startsWith("slot")) {
            operations.push({
                op: "takeCamera",
                id: name,
                slot: extractSlotIndex(name),
                ...base,
            });
            continue;
        }

        if (obj.type === "image" || obj.type === "Image") {
            operations.push({
                op: "drawImage",
                id: name || `img-${i}-${Date.now()}`,
                source: (obj as any).getSrc?.() || (obj as any).src || (obj as any)._element?.src || "",
                kind: name === "background" ? "background" : "sticker",
                opacity: obj.opacity ?? 1,
                ...base,
            });
            continue;
        }

        if (obj.type === "i-text" || obj.type === "text" || obj.type === "IText") {
            const objScaleY = obj.getScaledHeight() / (obj.height || 1);
            operations.push({
                op: "drawText",
                id: name || `text-${i}-${Date.now()}`,
                text: (obj as any).text || "",
                fontSize: Math.round((obj as any).fontSize * objScaleY * scaleX),  // 실제 화면 렌더링 배율 반영
                color: (obj as any).fill || "#000000",
                fontFamily: (obj as any).fontFamily,
                align: (obj as any).textAlign || "left",
                weight: (obj as any).fontWeight,
                opacity: obj.opacity ?? 1,
                ...base,
            });
            continue;
        }

        if (obj.type === "path" || obj.type === "Path") {
            const pathData = Array.isArray((obj as any).path) 
                ? (obj as any).path.map((p: any) => p.join(" ")).join(" ") 
                : (obj as any).path;
            
            // 다른 AI의 조언대로, 벡터 렌더링 오차를 없애기 위해 고해상도 비트맵을 생성합니다.
            // multiplier를 충분히 높여(4배 이상) 고해상도 결과물에서도 선명함을 유지합니다.
            const imageSource = obj.toDataURL({
                format: 'png',
                multiplier: Math.max(scaleX, 4),
                enableRetinaScaling: false
            });

            pathOperations.push({
                op: "drawPath",
                id: name || `path-${i}-${Date.now()}`,
                path: pathData,
                imageSource, // 고해상도 이미지 소스
                stroke: (obj as any).stroke || "#000000",
                strokeWidth: Math.round(((obj as any).strokeWidth || 1) * scaleX),
                opacity: obj.opacity ?? 1,
                // 하이브리드 지원: 기존 렌더러를 위해 unscaledWidth/Height 복구, 새 렌더러를 위해 dslScale 추가
                unscaledWidth: obj.width || 1,
                unscaledHeight: obj.height || 1,
                dslScaleX: (obj.scaleX || 1) * scaleX,
                dslScaleY: (obj.scaleY || 1) * scaleY,
                pathOffsetX: (obj as any).pathOffset?.x || 0,
                pathOffsetY: (obj as any).pathOffset?.y || 0,
                globalCompositeOperation: (obj as any).globalCompositeOperation || "source-over",
                ...base,
            });
            continue;
        }
    }

    operations.push(...pathOperations);

    return {
        meta: {
            id: `preset-${Date.now()}`,
            name: meta.name,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            schemaVersion: "1.0.0",
        },
        operations,
    };
}

function extractSlotIndex(name: string): number {
    const match = name.match(/(\d+)/);
    return match ? parseInt(match[1]) : 0;
}
