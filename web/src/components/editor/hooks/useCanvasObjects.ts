import { useState, useCallback, useRef } from "react";
import {
  Canvas,
  IText,
  FabricImage,
  Object as FabricObject,
  Group,
  Rect,
  Circle,
  Triangle,
  type TextStyleDeclaration,
} from "fabric";
import { refreshSlotCaptureLabels } from "../utils/refreshSlotCaptureLabels";
import { ensureFontsLoadedForText } from "../utils/ensureCanvasTextFonts";

export interface CustomFabricObject extends FabricObject {
  name?: string;
  slotShape?: "rect" | "circle";
}

export type ShapeType = "rect" | "circle" | "triangle";
export type ShapeMode = "fill" | "outline";

/** 텍스트 패널에서 “새 텍스트 추가” 시 그대로 쓰기 위한 스냅샷 */
export type TextCreationStyle = {
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  fill?: string;
  stroke?: string | null;
  strokeWidth?: number;
  textBackgroundColor?: string | null;
};

interface UseCanvasObjectsProps {
  fabricCanvas: Canvas | null;
  canvasSize: { width: number; height: number };
  saveToHistory: (canvas: Canvas | null) => void;
  createSlotGroup: (left: number, top: number, width: number, height: number, name: string, shapeType?: "rect" | "circle") => Group;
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
  /** 패널에서 고른 스타일(선택 없이도) — 단축키로 추가할 때도 동일하게 반영 */
  const textCreationDefaultsRef = useRef<TextCreationStyle>({});

  const syncTextCreationDefaults = useCallback((patch: TextCreationStyle) => {
    textCreationDefaultsRef.current = { ...textCreationDefaultsRef.current, ...patch };
  }, []);

  const addSlot = useCallback((shape: "rect" | "circle" = "rect") => {
    if (!fabricCanvas) return;
    const group = createSlotGroup(
      canvasSize.width / 2,
      canvasSize.height / 2,
      150, 150,
      `slot-manual-${Date.now()}`,
      shape
    );
    fabricCanvas.add(group);
    fabricCanvas.setActiveObject(group);
    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, canvasSize, createSlotGroup, saveToHistory]);

  const addText = useCallback((overrides?: TextCreationStyle) => {
    const canvas = fabricCanvas;
    if (!canvas) return;

    const snap = { ...textCreationDefaultsRef.current, ...overrides };
    // 배경 밝기 감지
    const hex = frameColor.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const defaultFill = luminance < 0.5 ? "#FFFFFF" : "#000000";

    const resolvedSize = snap.fontSize ?? fontSize;
    const resolvedWeight = snap.fontWeight ?? "normal";
    const resolvedFamily = snap.fontFamily ?? "Pretendard";
    const resolvedStyle: "normal" | "italic" =
      snap.fontStyle === "italic" ? "italic" : "normal";
    const resolvedFill = snap.fill ?? defaultFill;
    const sw = snap.strokeWidth ?? 0;
    const resolvedStroke = sw > 0 ? (snap.stroke ?? "#000000") : undefined;
    const resolvedBgColor = snap.textBackgroundColor ?? undefined;

    void (async () => {
      await ensureFontsLoadedForText({
        fontFamily: resolvedFamily,
        fontSize: resolvedSize,
        fontWeight: resolvedWeight,
        fontStyle: resolvedStyle,
      });
      if (!fabricCanvas || fabricCanvas !== canvas) return;

      const text = new IText("텍스트 입력", {
        left: canvasSize.width / 2,
        top: canvasSize.height / 2,
        fontSize: resolvedSize,
        fontFamily: resolvedFamily,
        fontWeight: resolvedWeight,
        fontStyle: resolvedStyle,
        fill: resolvedFill,
        stroke: resolvedStroke,
        strokeWidth: sw > 0 ? sw : 0,
        textBackgroundColor: resolvedBgColor,
        originX: "center",
        originY: "center",
        textAlign: "center",
        objectCaching: false,
        padding: Math.max(8, Math.round(resolvedSize * 0.2)),
      });
      // 글자 단위 styles가 남으면 객체 속성보다 우선해 앞·뒤 글리프만 다른 폰트로 보이는 경우가 있음
      text.removeStyle("fontFamily");
      text.removeStyle("fontWeight");
      text.removeStyle("fontStyle");
      text.removeStyle("fill");
      text.removeStyle("stroke");
      text.removeStyle("strokeWidth");
      text.removeStyle("textBackgroundColor");
      text.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
      text.initDimensions();
      canvas.add(text);
      canvas.setActiveObject(text);
      canvas.requestRenderAll();
      saveToHistory(canvas);
    })();
  }, [fabricCanvas, canvasSize, fontSize, frameColor, saveToHistory]);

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
    const origName = (activeObject as CustomFabricObject).name;
    if (origName?.startsWith("slot") && !origName.includes("label")) {
      (cloned as CustomFabricObject).name = `slot-manual-${Date.now()}`;
      (cloned as CustomFabricObject).slotShape = (activeObject as CustomFabricObject).slotShape;
    }
    fabricCanvas.add(cloned);
    fabricCanvas.setActiveObject(cloned);
    refreshSlotCaptureLabels(fabricCanvas);
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const STYLE_PROPS_CLEAR_ON_SET = [
    "fontFamily",
    "fontWeight",
    "fontStyle",
    "fill",
    "stroke",
    "strokeWidth",
  ] as const;

  const updateTextProperty = useCallback((property: string, value: any) => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject || !(activeObject instanceof IText)) return;

    if (property === "fontFamily" && typeof value === "string") {
      const it = activeObject;
      const fontSizePx = it.fontSize ?? 40;
      const fontWeightVal = it.fontWeight ?? "normal";
      const fontStyleVal: "normal" | "italic" =
        it.fontStyle === "italic" ? "italic" : "normal";
      void ensureFontsLoadedForText({
        fontFamily: value,
        fontSize: fontSizePx,
        fontWeight: fontWeightVal,
        fontStyle: fontStyleVal,
      }).then(() => {
        if (!fabricCanvas) return;
        const cur = fabricCanvas.getActiveObject();
        if (cur !== it || !(cur instanceof IText)) return;
        cur.removeStyle("fontFamily");
        cur.set("fontFamily", value);
        cur.set("dirty", true);
        cur.initDimensions();
        fabricCanvas.requestRenderAll();
        saveToHistory(fabricCanvas);
      });
      return;
    }

    if ((STYLE_PROPS_CLEAR_ON_SET as readonly string[]).includes(property)) {
      activeObject.removeStyle(property as keyof TextStyleDeclaration);
    }
    activeObject.set(property as any, value);
    activeObject.set("dirty", true);
    if (property === "fontSize" || property === "fontWeight" || property === "fontStyle") {
      activeObject.initDimensions();
    }
    fabricCanvas.requestRenderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  return {
    selectedObject,
    setSelectedObject,
    fontSize,
    setFontSize,
    syncTextCreationDefaults,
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
