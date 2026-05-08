import { useState, useCallback, useRef, useEffect } from "react";
import {
  Canvas,
  Rect,
  IText,
  FabricText,
  Group,
  Object as FabricObject,
  Control,
  controlsUtils,
  PencilBrush,
  FabricImage
} from "fabric";

interface UseFabricCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  containerRef: React.RefObject<HTMLDivElement>;
  frameType: any;
  frameColor: string;
  bgImage: string | null;
  deviceOrientation: "portrait" | "landscape";
  saveToHistory: (canvas: Canvas | null) => void;
  setHistory: (history: any) => void;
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
}: UseFabricCanvasProps) {
  const [fabricCanvas, setFabricCanvas] = useState<Canvas | null>(null);
  const fabricCanvasRef = useRef<Canvas | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null);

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
      // fabricCanvas.on("object:removed") will handle saveToHistory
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
      x: 0.5,
      y: -0.5,
      offsetY: -16,
      offsetX: 16,
      cursorStyle: "pointer",
      mouseUpHandler: deleteObject,
      render: renderDeleteIcon,
    });

    if (FabricObject.ownDefaults) {
      FabricObject.ownDefaults.controls = controls;
    }
    FabricObject.prototype.controls = controls;
  }, [saveToHistory]);

  const createSlotGroup = (
    left: number, top: number,
    width: number, height: number,
    name: string
  ): Group => {
    const rect = new Rect({
      width, height,
      fill: "rgba(0, 0, 0, 0.12)", // 배경을 좀 더 진하게 하여 레이어 구분 강화
      rx: 8, ry: 8, // 둥근 모서리 반경 확대
      originX: "center", originY: "center",
      stroke: "rgba(0, 0, 0, 0.25)", // 테두리 선명도 강화
      strokeWidth: 2,
      strokeDashArray: [8, 4], // 점선 간격 최적화
      shadow: {
        color: "rgba(0, 0, 0, 0.1)",
        blur: 8,
        offsetX: 0,
        offsetY: 2,
      } as any,
    });

    const icon = new FabricText("📷", {
      fontSize: Math.min(width, height) * 0.25,
      originX: "center", originY: "center",
      top: -Math.min(width, height) * 0.07,
      selectable: false, evented: false,
    });

    const label = new FabricText("사진 슬롯", {
      fontSize: Math.min(width, height) * 0.1,
      fill: "rgba(0,0,0,0.35)",
      originX: "center", originY: "center",
      top: Math.min(width, height) * 0.17,
      selectable: false, evented: false,
      fontFamily: "Pretendard",
    });

    const group = new Group([rect, icon, label], {
      left, top,
      originX: "center", originY: "center",
      selectable: true,
    });

    group.on('scaling', () => {
      const sx = group.scaleX || 1;
      const sy = group.scaleY || 1;
      const minScale = Math.min(sx, sy);
      const maxScale = Math.max(sx, sy);
      
      icon.set({
        scaleX: minScale / sx,
        scaleY: minScale / sy,
        top: (-Math.min(group.width, group.height) * 0.07) * (sy !== 0 ? minScale / sy : 1)
      });
      
      label.set({
        scaleX: minScale / sx,
        scaleY: minScale / sy,
        top: (Math.min(group.width, group.height) * 0.17) * (sy !== 0 ? minScale / sy : 1)
      });
      
      rect.set({
        strokeWidth: 2 / maxScale
      });
    });

    group.on('modified', () => {
      const sx = group.scaleX || 1;
      const sy = group.scaleY || 1;
      
      if (sx === 1 && sy === 1) return;

      const newWidth = group.width * sx;
      const newHeight = group.height * sy;
      
      group.set({
        width: newWidth,
        height: newHeight,
        scaleX: 1,
        scaleY: 1
      });
      
      rect.set({
        width: newWidth,
        height: newHeight,
        strokeWidth: 2
      });

      const minDim = Math.min(newWidth, newHeight);
      icon.set({
        fontSize: minDim * 0.25,
        top: -minDim * 0.07,
        scaleX: 1,
        scaleY: 1
      });
      
      label.set({
        fontSize: minDim * 0.1,
        top: minDim * 0.17,
        scaleX: 1,
        scaleY: 1
      });
      
      group.setCoords();
    });

    (group as any).name = name;  // ← 생성 후 별도 할당
    return group;
  };

  const initCanvas = useCallback(() => {
    if (!canvasRef.current || !containerRef.current) return;

    // 데스크톱 웹에서도 모바일 앱과 같은 UI를 유지하기 위해 레이아웃 변수들을 고정합니다.
    // 기존에 가로 모드(landscape)일 때 0으로 설정되던 값들을 모바일 기준 값으로 고정하여 
    // 웹에서도 하단 메뉴가 캔버스를 가리지 않도록 합니다.
    const padding = 20; 
    const headerHeight = 64; // 상단 헤더 높이
    const footerHeight = 120; // 하단 네비게이션 높이 (웹에서도 항상 반영)
    const activeMenuWidth = 0; // 사이드 메뉴 미사용

    const availableWidth = containerRef.current.clientWidth - activeMenuWidth - padding * 2;
    const availableHeight = window.innerHeight - headerHeight - footerHeight - padding * 2;

    const ratio = frameType.ratio;

    // 화면 너비의 90%를 목표로 하되 가용 너비를 넘지 않음
    let displayWidth = availableWidth * 0.95;
    let displayHeight = displayWidth * ratio;

    // 만약 계산된 높이가 가용 높이를 초과하면 높이에 맞춤
    if (displayHeight > availableHeight) {
      displayHeight = availableHeight * 0.95;
      displayWidth = displayHeight / ratio;
    }

    setCanvasSize({ width: displayWidth, height: displayHeight });

    const canvas = new Canvas(canvasRef.current, {
      width: displayWidth,
      height: displayHeight,
      selection: true,
      preserveObjectStacking: true,
      backgroundColor: "#FFFFFF", // Initial default
      perPixelTargeting: true,
      targetFindTolerance: 4,
    });

    // Layout slots
    const px = frameType.paddingX ?? 0.06;
    const py = frameType.paddingY ?? 0.06;
    const gap = frameType.gap ?? 0.06;
    const footer = frameType.footer ?? 0.15;
    const slotsCount = frameType.slots || 1;
    const layout = (frameType as any).layout || "vertical";

    if (layout === "grid") {
      const cols = 2;
      const rows = Math.ceil(slotsCount / cols);
      const gridSlotWidth = (displayWidth * (1 - 2 * px) - (cols - 1) * displayWidth * gap) / cols;
      const gridSlotHeight = (displayHeight * (1 - footer - 2 * py) - (rows - 1) * displayHeight * gap) / rows;

      for (let i = 0; i < slotsCount; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const group = createSlotGroup(
          displayWidth * px + col * (gridSlotWidth + displayWidth * gap) + gridSlotWidth / 2,
          displayHeight * py + row * (gridSlotHeight + displayHeight * gap) + gridSlotHeight / 2,
          gridSlotWidth, gridSlotHeight, `slot-${i}`
        );
        canvas.add(group);

      }
    } else if (layout === "horizontal") {
      const slotWidth = (displayWidth * (1 - 2 * px) - (slotsCount - 1) * displayWidth * gap) / slotsCount;
      const slotHeight = displayHeight * (1 - footer - 2 * py);
      for (let i = 0; i < slotsCount; i++) {
        const group = createSlotGroup(
          displayWidth * px + i * (slotWidth + displayWidth * gap) + slotWidth / 2,
          displayHeight * py + slotHeight / 2,
          slotWidth, slotHeight, `slot-${i}`
        );
        canvas.add(group);
      }
    } else {
      const slotWidth = displayWidth * (1 - 2 * px);
      const slotHeight = (displayHeight * (1 - footer - 2 * py) - (slotsCount - 1) * displayHeight * gap) / slotsCount;
      for (let i = 0; i < slotsCount; i++) {
        const group = createSlotGroup(
          displayWidth / 2,
          displayHeight * py + i * (slotHeight + displayHeight * gap) + slotHeight / 2,
          slotWidth, slotHeight, `slot-${i}`
        );
        canvas.add(group);
      }
    }

    // Set initial history
    const initialJson = JSON.stringify(canvas.toObject(["name", "selectable", "evented", "hasControls", "hasBorders", "rx", "ry", "stroke", "strokeWidth", "strokeDashArray"]));
    setHistory([initialJson]);

    canvas.on("object:modified", () => saveToHistory(canvas));
    canvas.on("object:added", () => saveToHistory(canvas));
    canvas.on("object:removed", () => saveToHistory(canvas));
    canvas.on("selection:created", (e) => setSelectedObject(e.selected ? e.selected[0] : null));
    canvas.on("selection:updated", (e) => setSelectedObject(e.selected ? e.selected[0] : null));
    canvas.on("selection:cleared", () => setSelectedObject(null));
    canvas.on("path:created", (e: any) => {
      const path = e.path;
      if (canvas.freeDrawingBrush && (canvas.freeDrawingBrush as any).globalCompositeOperation) {
        path.globalCompositeOperation = (canvas.freeDrawingBrush as any).globalCompositeOperation;
      }
      path.setControlsVisibility({
        mt: false,
        mb: false,
        ml: false,
        mr: false,
      });
    });

    setFabricCanvas(canvas);
    fabricCanvasRef.current = canvas;

    return () => {
      canvas.dispose();
    };
  }, [canvasRef, containerRef, frameType, deviceOrientation, saveToHistory, setHistory]);

  // 배경(색상/이미지) 업데이트 전용 useEffect (데이터 보존)
  useEffect(() => {
    if (!fabricCanvas) return;

    const updateBackground = async () => {
      if (bgImage) {
        const finalBgUrl = bgImage.startsWith("http")
          ? `${bgImage}${bgImage.includes("?") ? "&" : "?"}t=${Date.now()}`
          : bgImage;

        const img = await FabricImage.fromURL(finalBgUrl, { crossOrigin: "anonymous" });
        img.set({
          scaleX: fabricCanvas.width! / img.width!,
          scaleY: fabricCanvas.height! / img.height!,
          originX: "left",
          originY: "top",
        });
        fabricCanvas.set({ backgroundImage: img, backgroundColor: "" });
      } else {
        fabricCanvas.set({ backgroundImage: undefined, backgroundColor: frameColor });
      }
      fabricCanvas.renderAll();
      saveToHistory(fabricCanvas);
    };

    updateBackground();
  }, [fabricCanvas, frameColor, bgImage, saveToHistory]);

  const addSlot = useCallback(() => {
    if (!fabricCanvas) return;
    const group = createSlotGroup(
      canvasSize.width / 2,
      canvasSize.height / 2,
      150, 150,
      `slot-manual-${Date.now()}`
    );
    fabricCanvas.add(group);
    fabricCanvas.setActiveObject(group);
    fabricCanvas.renderAll();
  }, [fabricCanvas, canvasSize]);

  const addText = useCallback((fontSize: number) => {
    if (!fabricCanvas) return;
    const text = new IText("텍스트 입력", {
      left: canvasSize.width / 2,
      top: canvasSize.height / 2,
      fontSize: fontSize,
      fontFamily: "Pretendard",
      fontWeight: "900",
      fill: "#000000",
      originX: "center",
      originY: "center",
      textAlign: "center",
    });
    text.setControlsVisibility({
      mt: false,
      mb: false,
      ml: false,
      mr: false,
    });
    fabricCanvas.add(text);
    fabricCanvas.setActiveObject(text);
    fabricCanvas.renderAll();
  }, [fabricCanvas, canvasSize]);

  const addSticker = useCallback((input: string) => {
    if (!fabricCanvas) return;

    const isUrl = input.startsWith("data:") || input.startsWith("blob:") || input.startsWith("http");

    if (isUrl) {
      const finalUrl = input.startsWith("http")
        ? `${input}${input.includes("?") ? "&" : "?"}t=${Date.now()}`
        : input;

      FabricImage.fromURL(finalUrl, { crossOrigin: "anonymous" }).then((img) => {
        img.scaleToWidth(canvasSize.width * 0.4);
        img.set({
          left: canvasSize.width / 2,
          top: canvasSize.height / 2,
          originX: "center",
          originY: "center",
          name: "sticker",
          lockUniScaling: true, // 비율 고정
        });
        // 상하좌우 조절 핸들 숨기기 (대각선만 허용)
        img.setControlsVisibility({
          mt: false,
          mb: false,
          ml: false,
          mr: false,
        });
        fabricCanvas.add(img);
        fabricCanvas.setActiveObject(img);
        fabricCanvas.renderAll();
        // saveToHistory(fabricCanvas); // Remove redundant call
      }).catch((err) => {
        console.error("Failed to load sticker image:", err);
      });
    } else {
      const text = new IText(input, {
        left: canvasSize.width / 2,
        top: canvasSize.height / 2,
        fontSize: 100,
        originX: "center",
        originY: "center",
        name: "sticker",
      });
      text.setControlsVisibility({
        mt: false,
        mb: false,
        ml: false,
        mr: false,
      });
      fabricCanvas.add(text);
      fabricCanvas.setActiveObject(text);
      fabricCanvas.renderAll();
      // saveToHistory(fabricCanvas); // Remove redundant call
    }
  }, [fabricCanvas, canvasSize, saveToHistory]);

  const updateOrder = useCallback((direction: "up" | "down") => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;
    if (direction === "up") {
      fabricCanvas.bringObjectForward(activeObject);
    } else {
      fabricCanvas.sendObjectBackwards(activeObject);
    }
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const deleteSelected = useCallback(() => {
    if (!fabricCanvas) return;
    const activeObjects = fabricCanvas.getActiveObjects();
    fabricCanvas.remove(...activeObjects);
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
    // saveToHistory(fabricCanvas); // Remove redundant call
  }, [fabricCanvas, saveToHistory]);

  const toggleDrawing = useCallback((isDrawing: boolean, color: string, width: number, type: "pen" | "pencil" | "eraser" = "pencil", currentFrameColor: string = "#FFFFFF") => {
    if (!fabricCanvas) return;
    fabricCanvas.isDrawingMode = isDrawing;
    if (isDrawing) {
      const brush = new PencilBrush(fabricCanvas);
      brush.width = width;

      if (type === "eraser") {
        brush.color = currentFrameColor;
        (brush as any).globalCompositeOperation = 'destination-out';
      } else {
        brush.color = color;
        (brush as any).globalCompositeOperation = 'source-over';
      }

      fabricCanvas.freeDrawingBrush = brush;
    }
    fabricCanvas.renderAll();
  }, [fabricCanvas]);

  const updateTextProperty = useCallback((property: string, value: any) => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject || !(activeObject instanceof IText)) return;

    activeObject.set(property as any, value);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const cloneObject = useCallback(async () => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;

    const cloned = await activeObject.clone();
    cloned.set({
      left: activeObject.left! + 20,
      top: activeObject.top! + 20,
    });
    fabricCanvas.add(cloned);
    fabricCanvas.setActiveObject(cloned);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  return {
    fabricCanvas,
    canvasSize,
    selectedObject,
    initCanvas,
    addSlot,
    addText,
    addSticker,
    updateOrder,
    deleteSelected,
    cloneObject,
    toggleDrawing,
    updateTextProperty,
  };
}
