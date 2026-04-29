import React, {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Canvas,
  Rect,
  IText,
  Object as FabricObject,
} from "fabric";
import { motion, AnimatePresence } from "motion/react";
import {
  Type,
  Image as ImageIcon,
  Sticker,
  Layers,
  Square,
  RotateCcw,
  RefreshCw,
  X,
  Pencil,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FRAME_TYPES } from "./constants";
import FrameTypeSelector from "./components/FrameTypeSelector";
import FrameRegistrationModal from "./components/FrameRegistrationModal";
import StickerBrowserModal from "./components/StickerBrowserModal";
import AssetCreationModal from "./components/AssetCreationModal";
import ImagePanel from "./components/panels/ImagePanel";
import SlotPanel from "./components/panels/SlotPanel";
import TextPanel from "./components/panels/TextPanel";
import StickerPanel from "./components/panels/StickerPanel";
import DrawPanel from "./components/panels/DrawPanel";
import BackgroundPanel from "./components/panels/BackgroundPanel";
import { useEditorHistory } from "./hooks/useEditorHistory";
import { useFrameMetadata } from "./hooks/useFrameMetadata";
import { useFabricCanvas } from "./hooks/useFabricCanvas";

export default function EditorView({
  onBack,
  onSaveFrame,
  initialAction,
}: {
  onBack: () => void;
  onSaveFrame: (data: {
    url: string;
    type: any;
    backgroundColor: string;
    backgroundImage?: string;
  }) => void;
  initialAction?: "sticker-upload" | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    frameColor, setFrameColor,
    bgImage, setBgImage,
    frameType, setFrameType,
    frameName, setFrameName,
    frameDesc, setFrameDesc,
    visibility, setVisibility,
    showRegistration, setShowRegistration,
    showTypeSelector, setShowTypeSelector
  } = useFrameMetadata(initialAction);

  // We pass null first and update it after fabricCanvas is created
  // History management
  const { saveToHistory, undo, redo, setHistory, canUndo, canRedo } = useEditorHistory();

  const [deviceOrientation, setDeviceOrientation] = useState<"portrait" | "landscape">("portrait");

  const {
    fabricCanvas,
    canvasSize,
    selectedObject,
    initCanvas,
    addSlot,
    addText,
    addSticker,
    updateOrder,
    deleteSelected,
    toggleDrawing,
  } = useFabricCanvas({
    canvasRef,
    containerRef,
    frameType,
    frameColor,
    bgImage,
    deviceOrientation,
    saveToHistory,
    setHistory,
  });

  // Re-sync history hook with actual canvas when it's created
  useEffect(() => {
    if (fabricCanvas) {
      // This is a bit tricky since hooks are already initialized. 
      // But useEditorHistory uses fabricCanvas from its scope.
      // We might need to adjust useEditorHistory to take canvas as arg to its methods or use a ref.
    }
  }, [fabricCanvas]);

  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(40);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushWidth, setBrushWidth] = useState(5);
  const [brushType, setBrushType] = useState<"pen" | "pencil" | "eraser">("pen");
  const [eraserMode, setEraserMode] = useState<"stroke" | "area">("stroke");
  const [keywords, setKeywords] = useState<string[]>(["러블리", "시크", "봄", "네컷", "감성", "빈티지"]);
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showBgRemovalModal, setShowBgRemovalModal] = useState(initialAction === "sticker-upload");
  const [myStickers, setMyStickers] = useState<string[]>([]);

  // Device orientation tracking
  useEffect(() => {
    const updateOrientation = () => {
      setDeviceOrientation(window.innerWidth > window.innerHeight ? "landscape" : "portrait");
    };
    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);
    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
    };
  }, []);

  // Canvas Initialization
  useEffect(() => {
    return initCanvas();
  }, [initCanvas]);

  const handleToggleDrawing = (newDrawingMode: boolean) => {
    setIsDrawing(newDrawingMode);
    toggleDrawing(newDrawingMode, brushColor, brushWidth, brushType, frameColor);
    if (newDrawingMode) {
      setActiveTab("draw");
    } else {
      setActiveTab(null);
    }
  };

  // 드로잉 모드 실시간 동기화 및 탭 변경 시 클린업
  useEffect(() => {
    if (activeTab === "draw" && isDrawing) {
      toggleDrawing(true, brushColor, brushWidth, brushType, frameColor);
    } else if (activeTab !== "draw" && isDrawing) {
      setIsDrawing(false);
      toggleDrawing(false, brushColor, brushWidth, brushType, frameColor);
    }
  }, [activeTab, isDrawing, toggleDrawing, brushColor, brushWidth, brushType, frameColor]);

  const handleSave = () => {
    if (!fabricCanvas) return;
    fabricCanvas.discardActiveObject();

    const slots = fabricCanvas.getObjects().filter((o: any) => o.name?.startsWith("slot") && !o.name?.includes("label"));
    const slotsData = slots.map((o) => ({
      left: o.left,
      top: o.top,
      width: o.width! * o.scaleX!,
      height: o.height! * o.scaleY!,
      rx: (o as Rect).rx,
      ry: (o as Rect).ry,
      angle: o.angle,
    }));

    slots.forEach((s) => fabricCanvas.sendObjectToBack(s));
    const savedBgColor = fabricCanvas.backgroundColor;
    fabricCanvas.backgroundColor = "transparent";

    slots.forEach((slotObj: any) => {
      slotObj.set({ fill: "black", globalCompositeOperation: "destination-out" });
    });
    fabricCanvas.renderAll();

    const dataURL = fabricCanvas.toDataURL({
      multiplier: 1,
      format: "png",
      quality: 1,
      left: 0,
      top: 0,
      width: fabricCanvas.width,
      height: fabricCanvas.height,
    });

    fabricCanvas.backgroundColor = savedBgColor;
    slots.forEach((slotObj: any) => {
      slotObj.set({ fill: "#F0F0F0", stroke: "#E0E0E0", globalCompositeOperation: "source-over" });
    });
    fabricCanvas.renderAll();

    onSaveFrame({
      url: dataURL,
      backgroundColor: frameColor,
      backgroundImage: bgImage ?? undefined,
      type: {
        ...frameType,
        name: frameName,
        slots: slotsData.length,
        slotData: slotsData,
        canvasSize: { width: fabricCanvas.width, height: fabricCanvas.height },
      },
    });

    setShowRegistration(false);
  };

  return (
    <div className={cn("flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans", deviceOrientation === "landscape" && "flex-row")} ref={containerRef}>
      <div className={cn("flex-1 flex flex-col relative h-full", initialAction === "sticker-upload" && "opacity-0 invisible pointer-events-none")}>
        <header className={cn("flex items-center justify-between z-40 shrink-0 transition-all", deviceOrientation === "landscape" ? "absolute top-6 left-6 right-6 pointer-events-none p-0" : "h-16 px-4")}>
          <div className="flex items-center gap-2 pointer-events-auto">
            <button onClick={onBack} className={cn("rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform", deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10")}>
              <X size={deviceOrientation === "landscape" ? 24 : 20} className="text-gray-900" strokeWidth={2.5} />
            </button>
            <button onClick={() => undo(fabricCanvas)} disabled={!canUndo} className={cn("rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30", deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10")}>
              <RotateCcw size={deviceOrientation === "landscape" ? 22 : 18} className="text-gray-900" strokeWidth={2.5} />
            </button>
            <button onClick={() => redo(fabricCanvas)} disabled={!canRedo} className={cn("rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30", deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10")}>
              <RefreshCw size={deviceOrientation === "landscape" ? 22 : 18} className="text-gray-900" strokeWidth={2.5} />
            </button>
          </div>
          <button onClick={() => setShowRegistration(true)} className={cn("bg-[#2B2621] text-white rounded-full font-black shadow-lg active:scale-95 transition-transform pointer-events-auto shrink-0", deviceOrientation === "landscape" ? "hidden" : "px-6 py-2 text-sm")}>저장</button>
        </header>

        <div className={cn("flex-1 relative flex items-center justify-center overflow-hidden", deviceOrientation === "landscape" ? "p-12" : "p-6")} style={{ touchAction: isDrawing ? "none" : "auto" }} onClick={(e) => { if (e.target === e.currentTarget) { if (isDrawing) { handleToggleDrawing(false); } setActiveTab(null); }}}>
          <div className="relative shadow-[0_20px_50px_rgba(0,0,0,0.2)] bg-white transition-all duration-500" style={{ width: canvasSize.width, height: canvasSize.height }}>
            <canvas ref={canvasRef} />
          </div>
        </div>

        <AnimatePresence>
          {activeTab && (
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className={cn("bg-white/80 backdrop-blur-xl border-t border-white/20 z-30 overflow-hidden", deviceOrientation === "landscape" ? "absolute right-0 top-0 bottom-0 w-[420px] border-l border-t-0" : "absolute bottom-[88px] left-4 right-4 rounded-[32px] max-h-[60vh] shadow-[0_-10px_40px_rgba(0,0,0,0.1)]")}>
              <div className="p-6 h-full overflow-y-auto scrollbar-hide">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">{activeTab}</h3>
                  <button onClick={() => setActiveTab(null)} className="p-2 rounded-full hover:bg-gray-100 transition-colors"><X size={18} className="text-gray-400" /></button>
                </div>
                {activeTab === "image" && <ImagePanel fabricCanvas={fabricCanvas} frameType={frameType} canvasSize={canvasSize} />}
                {activeTab === "camera" && <SlotPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} onAddSlot={addSlot} updateOrder={updateOrder} />}
                {activeTab === "text" && <TextPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} fontSize={fontSize} setFontSize={setFontSize} onAddText={() => addText(fontSize)} updateOrder={updateOrder} deleteSelected={deleteSelected} />}
                {activeTab === "sticker" && <StickerPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} updateOrder={updateOrder} deleteSelected={deleteSelected} onOpenStickerModal={() => setShowStickerModal(true)} onOpenBgRemovalModal={() => setShowBgRemovalModal(true)} onAddSticker={addSticker} />}
                {activeTab === "draw" && <DrawPanel fabricCanvas={fabricCanvas} isDrawing={isDrawing} setIsDrawing={handleToggleDrawing} brushType={brushType} setBrushType={setBrushType} brushWidth={brushWidth} setBrushWidth={setBrushWidth} brushColor={brushColor} setBrushColor={setBrushColor} eraserMode={eraserMode} setEraserMode={setEraserMode} />}
                {activeTab === "background" && <BackgroundPanel bgImage={bgImage} setBgImage={setBgImage} frameColor={frameColor} setFrameColor={setFrameColor} />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <nav className={cn("bg-white/90 backdrop-blur-md border-t border-gray-100 z-40 transition-all", deviceOrientation === "landscape" ? "w-24 h-full flex flex-col items-center py-8 border-l border-t-0 absolute left-0" : "px-6 py-4 pb-8 flex items-center justify-between")}>
          {[
            { id: "image", label: "이미지", icon: <ImageIcon size={deviceOrientation === "landscape" ? 26 : 22} /> },
            { id: "camera", label: "슬롯", icon: <Square size={deviceOrientation === "landscape" ? 26 : 22} /> },
            { id: "text", label: "텍스트", icon: <Type size={deviceOrientation === "landscape" ? 26 : 22} /> },
            { id: "sticker", label: "스티커", icon: <Sticker size={deviceOrientation === "landscape" ? 26 : 22} /> },
            { id: "draw", label: "그리기", icon: <Pencil size={deviceOrientation === "landscape" ? 26 : 22} /> },
            { id: "background", label: "배경", icon: <Plus className="rotate-45" size={deviceOrientation === "landscape" ? 26 : 22} /> },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(activeTab === tab.id ? null : tab.id)} className={cn("flex flex-col items-center gap-1.5 transition-all relative", deviceOrientation === "landscape" ? "w-full py-4 text-gray-400" : "px-3 py-1", activeTab === tab.id ? "text-[#E55737]" : "text-gray-400")}>
              {activeTab === tab.id && deviceOrientation === "landscape" && <motion.div layoutId="activeTabIndicator" className="absolute right-0 top-0 bottom-0 w-1 bg-[#E55737] rounded-l-full" />}
              <div className={cn("transition-transform", activeTab === tab.id ? "scale-110" : "scale-100")}>{tab.icon}</div>
              <span className={cn("font-black", deviceOrientation === "landscape" ? "text-[12px]" : "text-[11px]")}>{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <FrameRegistrationModal isOpen={showRegistration} onClose={() => setShowRegistration(false)} onRegister={handleSave} frameName={frameName} setFrameName={setFrameName} frameDesc={frameDesc} setFrameDesc={setFrameDesc} keywords={keywords} setKeywords={setKeywords} visibility={visibility} setVisibility={setVisibility} />
      <StickerBrowserModal isOpen={showStickerModal} onClose={() => setShowStickerModal(false)} myStickers={myStickers} onSelectSticker={addSticker} />
      <AssetCreationModal isOpen={showBgRemovalModal} onClose={() => setShowBgRemovalModal(false)} initialAction={initialAction} onStickerCreated={(url) => setMyStickers((prev) => [url, ...prev])} onAddStickerToCanvas={addSticker} />
      <FrameTypeSelector isOpen={showTypeSelector} onSelect={(type) => { setFrameType(type); setShowTypeSelector(false); }} onBack={onBack} />
    </div>
  );
}
