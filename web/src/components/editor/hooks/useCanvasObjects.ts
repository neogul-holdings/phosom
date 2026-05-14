import { useState, useCallback } from "react";
import {
  Canvas,
  IText,
  FabricImage,
  Object as FabricObject,
  Group,
  Rect,
  Circle,
  Triangle,
} from "fabric";
import { refreshSlotCaptureLabels } from "../utils/refreshSlotCaptureLabels";

export type ShapeType = "rect" | "circle" | "triangle";
export type ShapeMode = "fill" | "outline";

interface UseCanvasObjectsProps {
  fabricCanvas: Canvas | null;
  canvasSize: { width: number; height: number };
  saveToHistory: (canvas: Canvas | null) => void;
  createSlotGroup: (left: number, top: number, width: number, height: number, name: string) => Group;
  frameColor: string;
}

export function useCanvasObjects({
  fabricCanvas,
  canvasSize,
  saveToHistory,
  createSlotGroup,
  frameColor
}: UseCanvasObjectsProps) {
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null);
  const [fontSize, setFontSize] = useState(40);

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
    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, canvasSize, createSlotGroup, saveToHistory]);

  const addText = useCallback(() => {
    if (!fabricCanvas) return;
    // 배경 밝기 감지
    const hex = frameColor.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const defaultFill = luminance < 0.5 ? "#FFFFFF" : "#000000";

    const text = new IText("텍스트 입력", {
      left: canvasSize.width / 2,
      top: canvasSize.height / 2,
      fontSize: fontSize,
      fontFamily: "Pretendard",
      fontWeight: "900",
      fill: defaultFill,
      originX: "center",
      originY: "center",
      textAlign: "center",
    });
    text.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
    fabricCanvas.add(text);
    fabricCanvas.setActiveObject(text);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, canvasSize, fontSize, saveToHistory]);

  const addSticker = useCallback((input: string) => {
    if (!fabricCanvas) return;
    const isUrl = input.startsWith("data:") || input.startsWith("blob:") || input.startsWith("http");
    
    if (isUrl) {
      const finalUrl = input.startsWith("http") ? `${input}${input.includes("?") ? "&" : "?"}t=${Date.now()}` : input;
      FabricImage.fromURL(finalUrl, { crossOrigin: "anonymous" }).then((img) => {
        img.scaleToWidth(canvasSize.width * 0.4);
        img.set({
          left: canvasSize.width / 2,
          top: canvasSize.height / 2,
          originX: "center",
          originY: "center",
          name: "sticker",
          lockUniScaling: true
        });
        img.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
        fabricCanvas.add(img);
        fabricCanvas.setActiveObject(img);
        fabricCanvas.renderAll();
        saveToHistory(fabricCanvas);
      }).catch(err => console.error(err));
    } else {
      const text = new IText(input, {
        left: canvasSize.width / 2,
        top: canvasSize.height / 2,
        fontSize: 100,
        originX: "center",
        originY: "center",
        name: "sticker"
      });
      text.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
      fabricCanvas.add(text);
      fabricCanvas.setActiveObject(text);
      fabricCanvas.renderAll();
      saveToHistory(fabricCanvas);
    }
  }, [fabricCanvas, canvasSize, saveToHistory]);

  const addShape = useCallback((type: ShapeType, color: string = "#000000", mode: ShapeMode = "fill") => {
    if (!fabricCanvas) return;
    const cx = canvasSize.width / 2;
    const cy = canvasSize.height / 2;
    const defaultSize = Math.min(canvasSize.width, canvasSize.height) * 0.3;
    // 채움 / 테두리만 모드. Line은 본질적으로 stroke이므로 mode와 무관하게 stroke만 사용.
    const isOutline = mode === "outline";
    const fillValue = isOutline ? "transparent" : color;
    const strokeValue = isOutline ? color : undefined;
    const strokeWidthValue = isOutline ? 4 : 0;

    let shape: FabricObject;

    if (type === "rect") {
      shape = new Rect({
        left: cx,
        top: cy,
        originX: "center",
        originY: "center",
        width: defaultSize,
        height: defaultSize,
        fill: fillValue,
        stroke: strokeValue,
        strokeWidth: strokeWidthValue,
      });
    } else if (type === "circle") {
      shape = new Circle({
        left: cx,
        top: cy,
        originX: "center",
        originY: "center",
        radius: defaultSize / 2,
        fill: fillValue,
        stroke: strokeValue,
        strokeWidth: strokeWidthValue,
      });
    } else if (type === "triangle") {
      shape = new Triangle({
        left: cx,
        top: cy,
        originX: "center",
        originY: "center",
        width: defaultSize,
        height: defaultSize,
        fill: fillValue,
        stroke: strokeValue,
        strokeWidth: strokeWidthValue,
      });
    } else {
      return;
    }

    (shape as unknown as { name?: string }).name = "shape";
    fabricCanvas.add(shape);
    fabricCanvas.setActiveObject(shape);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, canvasSize, saveToHistory]);

  const updateOrder = useCallback((direction: "up" | "down") => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;
    
    if (direction === "up") fabricCanvas.bringObjectForward(activeObject);
    else fabricCanvas.sendObjectBackwards(activeObject);

    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const deleteSelected = useCallback(() => {
    if (!fabricCanvas) return;
    const activeObjects = fabricCanvas.getActiveObjects();
    fabricCanvas.remove(...activeObjects);
    fabricCanvas.discardActiveObject();
    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const cloneObject = useCallback(async () => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;

    const cloned = await activeObject.clone();
    cloned.set({ left: activeObject.left! + 20, top: activeObject.top! + 20 });
    // Fabric clone()는 toObject/loadFromJSON 경로라 커스텀 `name`이 빠짐 → fabricCanvasToDsl에서 takeCamera로 안 나감
    const origName = (activeObject as unknown as { name?: string }).name;
    if (origName?.startsWith("slot") && !origName.includes("label")) {
      (cloned as unknown as { name?: string }).name = `slot-manual-${Date.now()}`;
    }
    fabricCanvas.add(cloned);
    fabricCanvas.setActiveObject(cloned);
    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const updateTextProperty = useCallback((property: string, value: any) => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject || !(activeObject instanceof IText)) return;
    
    activeObject.set(property as any, value);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  return {
    selectedObject,
    setSelectedObject,
    fontSize,
    setFontSize,
    addSlot,
    addText,
    addSticker,
    addShape,
    updateOrder,
    deleteSelected,
    cloneObject,
    updateTextProperty
  };
}
