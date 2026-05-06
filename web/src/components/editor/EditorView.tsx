import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { fabricCanvasToDsl } from "@/utils/fabricToDsl";
import { motion, AnimatePresence } from "motion/react";
import {
  Type,
  Image as ImageIcon,
  Sticker,
  Square,
  Pencil,
  Plus,
  X,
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
import EditorHeader from "./components/EditorHeader";
import FrameCanvas from "./components/FrameCanvas";
import { framesApi } from "@/lib/api/frames";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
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
    id: number;
    shareId: string;
    url: string;
    type: any;
    backgroundColor: string;
    backgroundImage?: string;
  }) => void;
  initialAction?: "sticker-upload" | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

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

  const handleSave = async () => {
    if (!fabricCanvas) return;

    try {
      toast.loading("프레임을 저장하는 중입니다...", { id: "frame-save" });
      fabricCanvas.discardActiveObject();

      // 0. 유효성 검사
      const mappedStatus = visibility === "public" ? "PUBLIC" : visibility === "link" ? "LINK_ONLY" : "PRIVATE";
      if (mappedStatus === "PUBLIC" && !frameName.trim()) {
        toast.error("전체 공개 시 프레임 제목은 필수입니다.", { id: "frame-save" });
        return;
      }

      // 1. DSL 변환 (맨 먼저)
      const dsl = fabricCanvasToDsl(fabricCanvas, { name: frameName || "이름 없는 프레임" });
      const recipeJson = JSON.stringify(dsl);

      // 2. 썸네일 캡처
      fabricCanvas.renderAll();
      const dataURL = fabricCanvas.toDataURL({ multiplier: 2, format: "png", quality: 1 });

      // 3. S3 업로드
      const res = await fetch(dataURL);
      const blob = await res.blob();
      const file = new File([blob], `frame_${Date.now()}.png`, { type: "image/png" });
      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl("FRAMES", file.type);
      await uploadToPresignedUrl(presignedUrl, file);

      // 4. API 등록
      const response = await framesApi.create({
        title: frameName || "이름 없는 프레임",
        description: frameDesc,
        imageUrl: fileUrl,
        recipeJson: recipeJson,
        isPublic: mappedStatus,
        categoryIds: [],
        price: 0
      });

      toast.success("프레임이 성공적으로 저장되었습니다!", { id: "frame-save" });
      const shareId = response.shareId;
      window.history.replaceState({}, "", `/?use_frame_id=${shareId}`);

      // 5. 슬롯 좌표 추출
      const slots = fabricCanvas.getObjects().filter((o: any) => o.name?.startsWith("slot"));
      const sortedSlots = [...slots].sort((a: any, b: any) => {
        const topDiff = (a.top ?? 0) - (b.top ?? 0);
        return Math.abs(topDiff) > 5 ? topDiff : (a.left ?? 0) - (b.left ?? 0);
      });
      const slotsData = sortedSlots.map((o: any) => ({
        left: o.left,
        top: o.top,
        width: o.getScaledWidth(),
        height: o.getScaledHeight(),
        rx: o.rx || 0,
        ry: o.ry || 0,
        angle: o.angle || 0,
      }));

      // 6. 부모에 전달
      onSaveFrame({
        id: response.id,
        shareId,
        url: fileUrl,
        backgroundColor: frameColor,
        backgroundImage: bgImage ?? undefined,
        type: {
          id: `custom-${shareId}`,
          name: frameName || "커스텀 프레임",
          slots: (dsl as any).operations.filter((op: any) => op.op === "takeCamera").length,
          slotData: (dsl as any).operations
            .filter((op: any) => op.op === "takeCamera")
            .sort((a: any, b: any) => a.slot - b.slot)
            .map((op: any) => ({
              centerX: op.x + op.width / 2,
              centerY: op.y + op.height / 2,
              width: op.width,
              height: op.height,
              angle: op.rotation || 0,
              rx: op.borderRadius || 0,
            })),
          canvasSize: {
            width: (dsl as any).operations.find((op: any) => op.op === "createCanvas")?.width || 1080,
            height: (dsl as any).operations.find((op: any) => op.op === "createCanvas")?.height || 1920,
          },
          ratio: ((dsl as any).operations.find((op: any) => op.op === "createCanvas")?.height || 1920) /
            ((dsl as any).operations.find((op: any) => op.op === "createCanvas")?.width || 1080),
          category: 'custom',
          operations: (dsl as any).operations,
        },
      });

      setShowRegistration(false);
    } catch (error: any) {
      console.error("Frame save failed:", error);
      toast.error(error.message || "프레임 저장 중 오류가 발생했습니다.", { id: "frame-save" });
    }
  };

  return (
    <div className={cn("flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans", deviceOrientation === "landscape" && "flex-row")} ref={containerRef}>
      <div className={cn("flex-1 flex flex-col relative h-full", initialAction === "sticker-upload" && "opacity-0 invisible pointer-events-none")}>
        <EditorHeader
          onBack={onBack}
          onUndo={() => undo(fabricCanvas)}
          onRedo={() => redo(fabricCanvas)}
          canUndo={canUndo}
          canRedo={canRedo}
          onSave={() => setShowRegistration(true)}
          deviceOrientation={deviceOrientation}
        />

        <FrameCanvas
          canvasRef={canvasRef}
          canvasSize={canvasSize}
          deviceOrientation={deviceOrientation}
          isDrawing={isDrawing}
          onCanvasClick={(e) => {
            if (e.target === e.currentTarget) {
              if (isDrawing) {
                handleToggleDrawing(false);
              }
              setActiveTab(null);
            }
          }}
        />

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
      <AssetCreationModal 
        isOpen={showBgRemovalModal} 
        onClose={() => {
          setShowBgRemovalModal(false);
          if (initialAction === "sticker-upload") {
            onBack();
          }
        }} 
        initialAction={initialAction} 
        onStickerCreated={(url) => setMyStickers((prev) => [url, ...prev])} 
        onAddStickerToCanvas={addSticker} 
      />
      <FrameTypeSelector isOpen={showTypeSelector} onSelect={(type) => { setFrameType(type); setShowTypeSelector(false); }} onBack={onBack} />
    </div>
  );
}
