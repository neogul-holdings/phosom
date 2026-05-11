import { useState, useCallback } from "react";
import { Canvas, IText, FabricImage, Object as FabricObject, Group } from "fabric";

interface UseCanvasObjectsProps {
  fabricCanvas: Canvas | null;
  canvasSize: { width: number; height: number };
  saveToHistory: (canvas: Canvas | null) => void;
  createSlotGroup: (left: number, top: number, width: number, height: number, name: string) => Group;
}

export function useCanvasObjects({
  fabricCanvas,
  canvasSize,
  saveToHistory,
  createSlotGroup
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
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, canvasSize, createSlotGroup, saveToHistory]);

  const addText = useCallback(() => {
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

  const updateOrder = useCallback((direction: "up" | "down") => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;
    
    if (direction === "up") fabricCanvas.bringObjectForward(activeObject);
    else fabricCanvas.sendObjectBackwards(activeObject);
    
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const deleteSelected = useCallback(() => {
    if (!fabricCanvas) return;
    const activeObjects = fabricCanvas.getActiveObjects();
    fabricCanvas.remove(...activeObjects);
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  const cloneObject = useCallback(async () => {
    if (!fabricCanvas) return;
    const activeObject = fabricCanvas.getActiveObject();
    if (!activeObject) return;
    
    const cloned = await activeObject.clone();
    cloned.set({ left: activeObject.left! + 20, top: activeObject.top! + 20 });
    fabricCanvas.add(cloned);
    fabricCanvas.setActiveObject(cloned);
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
    updateOrder,
    deleteSelected,
    cloneObject,
    updateTextProperty
  };
}
