import { CustomFabricObject } from "../components/editor/hooks/useCanvasObjects";

/** HTMLImageElement 또는 Fabric Image의 로컬 비트맵 크기 (픽셀). */
function getFabricImageNaturalSize(obj: any): { natW: number; natH: number } | null {
    const el = obj._element ?? (typeof obj.getElement === "function" ? obj.getElement() : null);
    if (el && el.naturalWidth > 0 && el.naturalHeight > 0) {
        return { natW: el.naturalWidth, natH: el.naturalHeight };
    }
    const w = typeof obj.width === "number" ? obj.width : 0;
    const h = typeof obj.height === "number" ? obj.height : 0;
    if (w > 0 && h > 0) return { natW: w, natH: h };
    return null;
}

/**
 * 에디터 박스(W×H) 안에 들어가는 한도에서, 실제 이미지 종횡비와 맞는 최대 직사각형.
 * Fabric 기본(origin 중심) 기준: (left, top)이 중심이므로 top-left = (left - W'/2, top - H'/2).
 */
function fitBoxToIntrinsicAspect(
    obj: { left: number; top: number; getScaledWidth: () => number; getScaledHeight: () => number },
    natW: number,
    natH: number,
): { x: number; y: number; width: number; height: number } {
    const W = obj.getScaledWidth();
    const H = obj.getScaledHeight();
    const ar = natW / natH;
    const br = W / H;
    let Wp: number;
    let Hp: number;
    if (ar > br) {
        Wp = W;
        Hp = W / ar;
    } else {
        Hp = H;
        Wp = H * ar;
    }
    return {
        x: obj.left - Wp / 2,
        y: obj.top - Hp / 2,
        width: Wp,
        height: Hp,
    };
}

function resolveCanvasBackgroundForDsl(canvas: any, frameBackground?: string): string {
    if (typeof frameBackground === "string" && frameBackground.trim() !== "") {
        return frameBackground.trim();
    }
    const c = canvas.backgroundColor;
    if (typeof c === "string" && c.trim() !== "") return c.trim();
    return "#ffffff";
}

export function fabricCanvasToDsl(
    canvas: any,
    meta: { name: string; frameBackground?: string },
): object {
    const TARGET_WIDTH = 1080;
    const scaleX = TARGET_WIDTH / canvas.width;
    const scaleY = TARGET_WIDTH / canvas.width; // 비율 유지

    const objects = canvas.getObjects();
    const operations: any[] = [];

    const canvasBg = resolveCanvasBackgroundForDsl(canvas, meta.frameBackground);

    // 슬롯 객체들만 추출 (캔버스에 추가된 순서 유지)
    const slots = objects.filter((o: any) => (o.name || "").startsWith("slot") && !o.name?.includes("label"));
    
    // 슬롯 객체별로 새로운 순차 인덱스 부여를 위한 맵 생성 (추가된 순서대로 0, 1, 2...)
    const slotToIndex = new Map();
    slots.forEach((s, idx) => slotToIndex.set(s, idx));

    operations.push({
        op: "createCanvas",
        id: "canvas",
        width: TARGET_WIDTH,
        height: Math.round(canvas.height * scaleY),
        background: canvasBg,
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

        if (name.startsWith("slot") && !name.includes("label")) {
            const children = (obj as any).getObjects?.() || [];
            const isCircle = children[0]?.type === "ellipse" || children[0]?.type === "Ellipse" || (obj as CustomFabricObject).slotShape === "circle";
            
            operations.push({
                op: "takeCamera",
                id: name,
                slot: slotToIndex.get(obj) ?? 0, // 시각적 위치 기반 순차 인덱스 사용
                shape: isCircle ? "circle" : "rect",
                borderRadius: isCircle ? 9999 : 0,
                ...base,
            });
            continue;
        }

        if (obj.type === "image" || obj.type === "Image") {
            let out = { ...base };
            const isSticker = name === "sticker";
            const angle = (obj as any).angle || 0;
            if (isSticker && Math.abs(angle) < 0.01) {
                const nat = getFabricImageNaturalSize(obj);
                if (nat) {
                    const fitted = fitBoxToIntrinsicAspect(obj, nat.natW, nat.natH);
                    out = {
                        x: parseFloat((fitted.x * scaleX).toFixed(2)),
                        y: parseFloat((fitted.y * scaleY).toFixed(2)),
                        width: parseFloat((fitted.width * scaleX).toFixed(2)),
                        height: parseFloat((fitted.height * scaleY).toFixed(2)),
                        rotation: base.rotation,
                    };
                }
            }
            operations.push({
                op: "drawImage",
                id: name || `img-${i}-${Date.now()}`,
                source: (obj as any).getSrc?.() || (obj as any).src || (obj as any)._element?.src || "",
                kind: name === "background" ? "background" : "sticker",
                opacity: obj.opacity ?? 1,
                ...out,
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
                fontStyle: (obj as any).fontStyle,
                stroke: (obj as any).stroke,
                strokeWidth: (obj as any).strokeWidth ? Math.round((obj as any).strokeWidth * objScaleY * scaleX) : undefined,
                textBackgroundColor: (obj as any).textBackgroundColor,
                opacity: obj.opacity ?? 1,
                ...base,
            });
            continue;
        }

        // 도형(Rect/Circle/Triangle) → drawPath로 변환. fill/stroke 모두 직렬화.
        if (
            obj.type === "rect" || obj.type === "Rect" ||
            obj.type === "circle" || obj.type === "Circle" ||
            obj.type === "triangle" || obj.type === "Triangle"
        ) {
            const W = (obj as any).width || 0;
            const H = (obj as any).height || 0;
            let pathData: string;
            if (obj.type === "circle" || obj.type === "Circle") {
                const R = (obj as any).radius || W / 2;
                pathData = `M 0 ${R} A ${R} ${R} 0 1 0 ${2 * R} ${R} A ${R} ${R} 0 1 0 0 ${R} Z`;
            } else if (obj.type === "triangle" || obj.type === "Triangle") {
                pathData = `M ${W / 2} 0 L ${W} ${H} L 0 ${H} Z`;
            } else {
                pathData = `M 0 0 L ${W} 0 L ${W} ${H} L 0 ${H} Z`;
            }
            const fillVal = (obj as any).fill;
            const hasFill = typeof fillVal === "string" && fillVal !== "" && fillVal !== "transparent";
            operations.push({
                op: "drawPath",
                id: name || `shape-${i}-${Date.now()}`,
                path: pathData,
                stroke: (obj as any).stroke || "transparent",
                strokeWidth: Math.round(((obj as any).strokeWidth || 0) * (obj.scaleX || 1) * scaleX),
                fill: hasFill ? fillVal : null,
                opacity: obj.opacity ?? 1,
                unscaledWidth: W || 1,
                unscaledHeight: H || 1,
                dslScaleX: (obj.scaleX || 1) * scaleX,
                dslScaleY: (obj.scaleY || 1) * scaleY,
                pathOffsetX: W / 2,
                pathOffsetY: H / 2,
                globalCompositeOperation: "source-over",
                ...base,
            });
            continue;
        }

        if (obj.type === "path" || obj.type === "Path") {
            const pathData = Array.isArray((obj as any).path) 
                ? (obj as any).path.map((p: any) => p.join(" ")).join(" ") 
                : (obj as any).path;
            
            operations.push({
                op: "drawPath",
                id: name || `path-${i}-${Date.now()}`,
                path: pathData,
                stroke: (obj as any).stroke || "#000000",
                strokeWidth: Math.round(((obj as any).strokeWidth || 1) * (obj.scaleX || 1) * scaleX),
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

    return {
        meta: {
            id: `preset-${Date.now()}`,
            name: meta.name,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            schemaVersion: "1.0.0",
        },
        /** recipeJson만 보고 배경색을 복원할 때 사용 (createCanvas.background와 동일) */
        canvasBackground: canvasBg,
        operations,
    };
}
