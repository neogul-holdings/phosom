import { useState, useCallback, useRef, useEffect } from "react";
import {
  Canvas,
  Rect,
  Ellipse,
  FabricText,
  IText,
  Path,
  Group,
  Object as FabricObject,
  Control,
  controlsUtils,
  FabricImage
} from "fabric";
import { useCanvasDraw } from "./useCanvasDraw";
import { useCanvasObjects, CustomFabricObject } from "./useCanvasObjects";
import { refreshSlotCaptureLabels } from "../utils/refreshSlotCaptureLabels";
import { ensureFontsLoadedForText } from "../utils/ensureCanvasTextFonts";

interface UseFabricCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  containerRef: React.RefObject<HTMLDivElement>;
  frameType: any;
  frameColor: string;
  bgImage: string | null;
  deviceOrientation: "portrait" | "landscape";
  saveToHistory: (canvas: Canvas | null) => void;
  setHistory: (history: any) => void;
  setFrameColor?: (color: string) => void;
  initialOperations?: any[] | null;
}

export function useFabricCanvas({
  canvasRef,
  containerRef,
  frameType,
  frameColor,
  bgImage,
  deviceOrientation,
  saveToHistory,
  setHistory,
  setFrameColor,
  initialOperations,
}: UseFabricCanvasProps) {
  const [fabricCanvas, setFabricCanvas] = useState<Canvas | null>(null);
  const fabricCanvasRef = useRef<Canvas | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // Initialize custom controls once
  useEffect(() => {
    const deleteIcon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23ff4d4d' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cline x1='18' y1='6' x2='6' y2='18'%3E%3C/line%3E%3Cline x1='6' y1='6' x2='18' y2='18'%3E%3C/line%3E%3C/svg%3E";
    const img = document.createElement("img");
    img.src = deleteIcon;

    const deleteObject = (eventData: any, transform: any) => {
      const target = transform.target;
      const canvas = target.canvas;
      canvas.remove(target);
      canvas.requestRenderAll();
      return true;
    };

    const renderDeleteIcon = (ctx: CanvasRenderingContext2D, left: number, top: number, styleOverride: any, fabricObject: any) => {
      const size = 24;
      ctx.save();
      ctx.translate(left, top);
      ctx.rotate((fabricObject.angle * Math.PI) / 180);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.restore();
    };

    const controls = controlsUtils.createObjectDefaultControls() as any;
    controls.deleteControl = new Control({
      x: 0.5, y: -0.5, offsetY: -16, offsetX: 16,
      cursorStyle: "pointer", mouseUpHandler: deleteObject, render: renderDeleteIcon,
    });

    if (FabricObject.ownDefaults) FabricObject.ownDefaults.controls = controls;
    FabricObject.prototype.controls = controls;
  }, []);

  const createSlotGroup = useCallback((
    left: number, top: number,
    width: number, height: number,
    name: string,
    shapeType: "rect" | "circle" = "rect"
  ): Group => {
    let rect;
    if (shapeType === "circle") {
      rect = new Ellipse({
        rx: width / 2, ry: height / 2, fill: "rgba(0, 0, 0, 0.12)",
        originX: "center", originY: "center",
        stroke: "rgba(0, 0, 0, 0.25)", strokeWidth: 2, strokeDashArray: [8, 4],
        shadow: { color: "rgba(0, 0, 0, 0.1)", blur: 8, offsetX: 0, offsetY: 2 } as any,
      });
    } else {
      rect = new Rect({
        width, height, fill: "rgba(0, 0, 0, 0.12)", rx: 8, ry: 8,
        originX: "center", originY: "center",
        stroke: "rgba(0, 0, 0, 0.25)", strokeWidth: 2, strokeDashArray: [8, 4],
        shadow: { color: "rgba(0, 0, 0, 0.1)", blur: 8, offsetX: 0, offsetY: 2 } as any,
      });
    }

    const icon = new FabricText("📷", {
      fontSize: Math.min(width, height) * 0.25, originX: "center", originY: "center",
      top: -Math.min(width, height) * 0.07, selectable: false, evented: false,
    });

    const label = new FabricText("사진 슬롯", {
      fontSize: Math.min(width, height) * 0.1, fill: "rgba(0,0,0,0.35)",
      originX: "center", originY: "center", top: Math.min(width, height) * 0.17,
      selectable: false, evented: false, fontFamily: "Pretendard",
    });

    const group = new Group([rect, icon, label], { left, top, originX: "center", originY: "center", selectable: true });

    group.on('scaling', () => {
      const sx = group.scaleX || 1; const sy = group.scaleY || 1;
      const minScale = Math.min(sx, sy); const maxScale = Math.max(sx, sy);
      icon.set({ scaleX: minScale / sx, scaleY: minScale / sy, top: (-Math.min(group.width, group.height) * 0.07) * (sy !== 0 ? minScale / sy : 1) });
      label.set({ scaleX: minScale / sx, scaleY: minScale / sy, top: (Math.min(group.width, group.height) * 0.17) * (sy !== 0 ? minScale / sy : 1) });
      rect.set({ strokeWidth: 2 / maxScale });
    });

    group.on('modified', () => {
      const sx = group.scaleX || 1; const sy = group.scaleY || 1;
      if (sx === 1 && sy === 1) return;
      const newWidth = group.width * sx; const newHeight = group.height * sy;
      group.set({ width: newWidth, height: newHeight, scaleX: 1, scaleY: 1 });
      if (shapeType === "circle") {
        rect.set({ rx: newWidth / 2, ry: newHeight / 2, strokeWidth: 2 });
      } else {
        rect.set({ width: newWidth, height: newHeight, strokeWidth: 2 });
      }
      const minDim = Math.min(newWidth, newHeight);
      icon.set({ fontSize: minDim * 0.25, top: -minDim * 0.07, scaleX: 1, scaleY: 1 });
      label.set({ fontSize: minDim * 0.1, top: minDim * 0.17, scaleX: 1, scaleY: 1 });
      group.setCoords();
    });

    (group as CustomFabricObject).name = name;
    (group as CustomFabricObject).slotShape = shapeType;
    return group;
  }, []);

  // Initialize Sub-hooks
  const {
    isDrawing, setIsDrawing, brushColor, setBrushColor, brushWidth, setBrushWidth,
    toggleDrawing
  } = useCanvasDraw(fabricCanvas);

  const {
    selectedObject, setSelectedObject, fontSize, setFontSize,
    addSlot, addText, addSticker, addShape, updateOrder, deleteSelected, cloneObject, updateTextProperty,
    syncTextCreationDefaults,
  } = useCanvasObjects({ fabricCanvas, canvasSize, saveToHistory, createSlotGroup, frameColor });

  const initCanvas = useCallback(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const padding = 20; const headerHeight = 64; const footerHeight = 120;
    const availableWidth = containerRef.current.clientWidth - padding * 2;
    const availableHeight = window.innerHeight - headerHeight - footerHeight - padding * 2;
    const ratio = frameType.ratio;

    let displayWidth = availableWidth * 0.95;
    let displayHeight = displayWidth * ratio;

    if (displayHeight > availableHeight) {
      displayHeight = availableHeight * 0.95;
      displayWidth = displayHeight / ratio;
    }

    setCanvasSize({ width: displayWidth, height: displayHeight });
    
    // 캔버스 초기화
    const canvas = new Canvas(canvasRef.current, {
      width: displayWidth, height: displayHeight, selection: true, preserveObjectStacking: true,
      backgroundColor: "#FFFFFF", perPixelTargeting: true, targetFindTolerance: 4,
    });

    // --- 복원 로직 시작 ---
    if (initialOperations && initialOperations.length > 0) {
      const storedW = frameType.canvasSize?.width || 1080;
      const storedH = frameType.canvasSize?.height || (1080 * frameType.ratio);
      const scaleX = displayWidth / storedW;
      const scaleY = displayHeight / storedH;

      const loadOps = async () => {
        for (const op of initialOperations) {
          if (op.op === "takeCamera") {
            const group = createSlotGroup(
              (op.x + op.width / 2) * scaleX,
              (op.y + op.height / 2) * scaleY,
              op.width * scaleX,
              op.height * scaleY,
              `slot-${op.slot ?? 0}`,
              op.shape === "circle" ? "circle" : "rect"
            );
            const slotAngle = op.angle || op.rotation || 0;
            if (slotAngle) group.set({ angle: slotAngle });
            canvas.add(group);
          } else if (op.op === "drawImage") {
            const src = op.source || op.image_url;
            if (src) {
              try {
                const img = await FabricImage.fromURL(src, { crossOrigin: "anonymous" });
                img.set({
                  left: (op.x + op.width / 2) * scaleX,
                  top: (op.y + op.height / 2) * scaleY,
                  originX: "center",
                  originY: "center",
                  scaleX: (op.width * scaleX) / img.width!,
                  scaleY: (op.height * scaleY) / img.height!,
                  angle: op.angle || op.rotation || 0,
                  opacity: op.opacity ?? 1,
                });
                canvas.add(img);
              } catch (e) { console.warn("Failed to load sticker during restore", e); }
            }
          } else if (op.op === "createCanvas") {
            if (op.background && typeof op.background === "string") {
              canvas.set({ backgroundColor: op.background });
              if (setFrameColor) setFrameColor(op.background);
            }
          } else if (op.op === "drawPath") {
            const pathScaleX = (op.dslScaleX || 1) * scaleX;
            const pathScaleY = (op.dslScaleY || 1) * scaleY;
            
            const path = new Path(op.path, {
              left: (op.x + op.width / 2) * scaleX,
              top: (op.y + op.height / 2) * scaleY,
              stroke: op.stroke || "#000000",
              strokeWidth: (op.strokeWidth || 2) * (displayWidth / 1080),
              fill: "transparent",
              originX: "center",
              originY: "center",
              scaleX: pathScaleX,
              scaleY: pathScaleY,
              strokeUniform: true,
              opacity: op.opacity ?? 1,
              globalCompositeOperation: op.globalCompositeOperation || "source-over",
              selectable: true,
            });
            path.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
            canvas.add(path);
          } else if (op.op === "drawText") {
            const fs = (op.fontSize || 40) * scaleX;
            await ensureFontsLoadedForText({
              fontFamily: op.fontFamily || "Pretendard",
              fontSize: fs,
              fontWeight: op.weight || "normal",
              fontStyle: "normal",
            });
            const text = new IText(op.text, {
              left: (op.x + op.width / 2) * scaleX,
              top: (op.y + op.height / 2) * scaleY,
              fontSize: fs,
              fill: op.color || "#000000",
              fontFamily: op.fontFamily || "Pretendard",
              fontWeight: op.weight || "normal",
              textAlign: op.align || "center",
              originX: "center",
              originY: "center",
              angle: op.rotation || op.angle || 0,
              opacity: op.opacity ?? 1,
              objectCaching: false,
              padding: Math.max(8, Math.round(fs * 0.2)),
            });
            text.removeStyle("fontFamily");
            text.removeStyle("fontWeight");
            text.removeStyle("fontStyle");
            text.removeStyle("fill");
            text.removeStyle("stroke");
            text.removeStyle("strokeWidth");
            text.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
            text.initDimensions();
            canvas.add(text);
          }
        }
        refreshSlotCaptureLabels(canvas);
        canvas.renderAll();
        saveToHistory(canvas);
      };
      loadOps();
    } else {
      // 기존 기본 레이아웃 생성 로직
      const px = frameType.paddingX ?? 0.06; const py = frameType.paddingY ?? 0.06;
      const gap = frameType.gap ?? 0.06; const footer = frameType.footer ?? 0.15;
      const slotsCount = frameType.slots || 1; const layout = (frameType as any).layout || "vertical";

      if (layout === "grid") {
        const cols = 2; const rows = Math.ceil(slotsCount / cols);
        const gw = (displayWidth * (1 - 2 * px) - (cols - 1) * displayWidth * gap) / cols;
        const gh = (displayHeight * (1 - footer - 2 * py) - (rows - 1) * displayHeight * gap) / rows;
        for (let i = 0; i < slotsCount; i++) {
          const col = i % cols; const row = Math.floor(i / cols);
          canvas.add(createSlotGroup(displayWidth * px + col * (gw + displayWidth * gap) + gw / 2, displayHeight * py + row * (gh + displayHeight * gap) + gh / 2, gw, gh, `slot-${i}`));
        }
      } else if (layout === "horizontal") {
        const sw = (displayWidth * (1 - 2 * px) - (slotsCount - 1) * displayWidth * gap) / slotsCount;
        const sh = displayHeight * (1 - footer - 2 * py);
        for (let i = 0; i < slotsCount; i++) {
          canvas.add(createSlotGroup(displayWidth * px + i * (sw + displayWidth * gap) + sw / 2, displayHeight * py + sh / 2, sw, sh, `slot-${i}`));
        }
      } else {
        const sw = displayWidth * (1 - 2 * px);
        // 세로 스택 간격은 높이 기준(그리드 행 간격과 동일). displayWidth*gap이면 세로형에서 슬롯 높이가 과대 → 하단이 캔버스 밖으로 나감.
        const sh =
          (displayHeight * (1 - footer - 2 * py) - (slotsCount - 1) * displayHeight * gap) /
          slotsCount;
        for (let i = 0; i < slotsCount; i++) {
          canvas.add(createSlotGroup(displayWidth / 2, displayHeight * py + i * (sh + displayHeight * gap) + sh / 2, sw, sh, `slot-${i}`));
        }
      }
      refreshSlotCaptureLabels(canvas);
    }

    const initialJson = JSON.stringify(canvas.toObject(["name", "selectable", "evented", "hasControls", "hasBorders", "rx", "ry", "stroke", "strokeWidth", "strokeDashArray"]));
    setHistory([initialJson]);

    const isTransient = (e: { target?: { __guide?: boolean; excludeFromExport?: boolean } }) =>
      !!(e.target?.__guide || e.target?.excludeFromExport);
    canvas.on("object:modified", (e) => { if (!isTransient(e)) saveToHistory(canvas); });
    canvas.on("object:added", (e) => { if (!isTransient(e)) saveToHistory(canvas); });
    canvas.on("object:removed", (e) => { if (!isTransient(e)) saveToHistory(canvas); });
    canvas.on("selection:created", (e) => setSelectedObject(e.selected ? e.selected[0] : null));
    canvas.on("selection:updated", (e) => setSelectedObject(e.selected ? e.selected[0] : null));
    canvas.on("selection:cleared", () => setSelectedObject(null));
    canvas.on("path:created", (e: any) => e.path.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false }));

    setFabricCanvas(canvas);
    fabricCanvasRef.current = canvas;
    return () => { canvas.dispose(); };
  }, [canvasRef, containerRef, frameType, deviceOrientation, saveToHistory, setHistory, createSlotGroup, setSelectedObject, initialOperations]);

  // [추가] 배경색 밝기 감지 및 대비 색상 적용 로직
  useEffect(() => {
    if (!fabricCanvas) return;

    // 밝기 계산 함수 (Luminance)
    const isDarkColor = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      return luminance < 0.5;
    };

    const isDark = isDarkColor(frameColor);
    const contrastColor = isDark ? "rgba(255, 255, 255, 0.8)" : "rgba(0, 0, 0, 0.6)";
    const subContrastColor = isDark ? "rgba(255, 255, 255, 0.4)" : "rgba(0, 0, 0, 0.25)";
    const slotFill = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.05)";

    // 캔버스의 모든 객체를 순회하며 슬롯과 텍스트 색상 업데이트
    fabricCanvas.getObjects().forEach((obj: any) => {
      // 사진 슬롯인 경우
      if (obj.name && obj.name.startsWith("slot")) {
        const objects = obj.getObjects ? obj.getObjects() : [];
        if (objects.length >= 3) {
          const rect = objects[0];
          const icon = objects[1];
          const label = objects[2];

          rect.set({ 
            stroke: contrastColor, 
            fill: slotFill,
            shadow: { color: isDark ? "rgba(0, 0, 0, 0.3)" : "rgba(0, 0, 0, 0.1)", blur: 8, offsetX: 0, offsetY: 2 } as any
          });
          label.set({ fill: subContrastColor });
          // 아이콘(이모지)은 기본적으로 색상이 있으나, 텍스트 스타일인 경우 대비를 위해 투명도 조절 가능
          icon.set({ opacity: isDark ? 0.9 : 0.7 });
        }
      }
      
      // 사용자 텍스트인 경우 (기본 색상이 검은색/회색 계열일 때만 자동 전환)
      if (obj.type === "text" || obj.type === "i-text") {
        // 사용자가 명시적으로 색상을 바꾼 경우는 제외하고 기본값인 경우만 대응 가능
        // 여기서는 간단하게 모든 텍스트에 대해 배경색이 극단적일 때 가독성 확보를 위한 처리 제안 가능
      }
    });

    fabricCanvas.renderAll();
  }, [fabricCanvas, frameColor]);

  useEffect(() => {
    if (!fabricCanvas) return;
    const updateBackground = async () => {
      if (bgImage) {
        const finalBgUrl = bgImage.startsWith("http") ? `${bgImage}${bgImage.includes("?") ? "&" : "?"}t=${Date.now()}` : bgImage;
        const img = await FabricImage.fromURL(finalBgUrl, { crossOrigin: "anonymous" });
        img.set({ scaleX: fabricCanvas.width! / img.width!, scaleY: fabricCanvas.height! / img.height!, originX: "left", originY: "top" });
        fabricCanvas.set({ backgroundImage: img, backgroundColor: "" });
      } else {
        fabricCanvas.set({ backgroundImage: undefined, backgroundColor: frameColor });
      }
      fabricCanvas.renderAll();
      saveToHistory(fabricCanvas);
    };
    updateBackground();
  }, [fabricCanvas, frameColor, bgImage, saveToHistory]);

  return {
    fabricCanvas, canvasSize, selectedObject, initCanvas,
    addSlot, addText, addSticker, addShape, updateOrder, deleteSelected, cloneObject, toggleDrawing, updateTextProperty,
    syncTextCreationDefaults,
    isDrawing, setIsDrawing, brushColor, setBrushColor, brushWidth, setBrushWidth,
    fontSize, setFontSize
  };
}
