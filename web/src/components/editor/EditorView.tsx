import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { assetsApi } from "@/lib/api/assets";
import { fetchApi } from "@/lib/api";
import type { AssetResponse } from "@/lib/api/types";
import { fabricCanvasToDsl } from "@/utils/fabricToDsl";
import { motion, AnimatePresence } from "motion/react";
import {
  Type,
  Image as ImageIcon,
  Sticker,
  Square,
  Pencil,
  Plus,
  Camera,
  Palette,
  X,
  ChevronUp,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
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
import { HexColorPicker, HexColorInput } from "react-colorful";
import { Check } from "lucide-react";

interface SavedFrameData {
  id: number;
  shareId: string;
  url: string;
  backgroundColor: string;
  backgroundImage?: string;
  type: {
    id: string;
    name: string;
    slots: number;
    slotData: Array<{
      centerX: number;
      centerY: number;
      width: number;
      height: number;
      angle: number;
      rx: number;
    }>;
    canvasSize: {
      width: number;
      height: number;
    };
    ratio: number;
    category: string;
    operations: any[];
  };
}

export default function EditorView({
  onBack,
  onGoToExplore,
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
  onGoToExplore: () => void;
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

  // 웹에서도 모바일 앱 같은 UI를 유지하기 위해 화면 방향을 'portrait'(세로)로 고정합니다.
  const deviceOrientation = "portrait";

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
    cloneObject,
    toggleDrawing,
    updateTextProperty,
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
  const [keywords, setKeywords] = useState<string[]>([]);
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showBgRemovalModal, setShowBgRemovalModal] = useState(initialAction === "sticker-upload");
  const [stickerUploadMode, setStickerUploadMode] = useState<"remove-bg" | "normal">("remove-bg");
  const [myStickers, setMyStickers] = useState<string[]>([]);
  const [serverAssets, setServerAssets] = useState<AssetResponse[]>([]);
  const [publicAssets, setPublicAssets] = useState<AssetResponse[]>([]);
  const [likedAssets, setLikedAssets] = useState<AssetResponse[]>([]);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSavingFrame, setIsSavingFrame] = useState(false);
  const [savedFrameInfo, setSavedFrameInfo] = useState<SavedFrameData | null>(null);
  const [panelHeight, setPanelHeight] = useState(300);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  // 탭 변경 시 패널 높이 및 최소화 상태 초기화
  useEffect(() => {
    if (activeTab) {
      setPanelHeight(300);
      setIsMinimized(false);
    }
  }, [activeTab]);

  useEffect(() => {
    const fetchAssets = async () => {
      try {
        const [myData, publicData, likedData] = await Promise.all([
          assetsApi.getMyAssets(),
          fetchApi<any>("/assets?size=30"),
          assetsApi.getLikedAssets({ size: 30 })
        ]);
        setServerAssets(myData.content || []);
        setPublicAssets((publicData.content || publicData) || []);
        setLikedAssets(likedData.content || []);
      } catch (error) {
        console.error("Failed to fetch assets:", error);
      }
    };
    fetchAssets();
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
    if (!fabricCanvas || isSavingFrame) return;

    try {
      setIsSavingFrame(true);
      toast.loading("프레임을 저장하는 중입니다...", { id: "frame-save" });
      fabricCanvas.discardActiveObject();

      // 0. 유효성 검사
      if (!visibility) {
        toast.error("공개 범위를 선택해주세요.", { id: "frame-save" });
        return;
      }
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
      const dataURL = fabricCanvas.toDataURL({ multiplier: 1.5, format: "webp", quality: 0.85 });

      // 3. S3 업로드
      const res = await fetch(dataURL);
      const blob = await res.blob();
      const file = new File([blob], `frame_${Date.now()}.webp`, { type: "image/webp" });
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

      // 6. 부모에 전달 대신 상태 저장
      const frameData = {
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
      };

      setSavedFrameInfo(frameData);
      setSaveSuccess(true);
      setShowRegistration(false);
    } catch (error: any) {
      console.error("Frame save failed:", error);
      toast.error(error.message || "프레임 저장 중 오류가 발생했습니다.", { id: "frame-save" });
    } finally {
      setIsSavingFrame(false);
    }
  };

  // 패널 높이 조절을 위한 상태 및 로직
  const isResizing = useRef(false);
  const panelHeightRef = useRef(panelHeight);

  // 패널 높이 상태와 Ref 동기화
  useEffect(() => {
    panelHeightRef.current = panelHeight;
  }, [panelHeight]);

  // [수정] 핸들러들의 초기화 순서가 중요합니다. (Referenced in dependencies)
  const handleResizing = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isResizing.current) return;

    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const newHeight = window.innerHeight - clientY - 104;

    if (newHeight > 0 && newHeight < window.innerHeight * 0.45) {
      setPanelHeight(newHeight);
    }
  }, []);

  const stopResizing = useCallback(() => {
    if (!isResizing.current) return;
    isResizing.current = false;
    document.removeEventListener("mousemove", handleResizing);
    document.removeEventListener("mouseup", stopResizing);
    document.removeEventListener("touchmove", handleResizing);
    document.removeEventListener("touchend", stopResizing);

    if (panelHeightRef.current < 120) {
      if (activeTab === "draw") {
        setIsMinimized(true);
      } else {
        setActiveTab(null);
      }
    } else if (panelHeightRef.current < 150) {
      setPanelHeight(150);
    }
  }, [activeTab, handleResizing]);

  const startResizing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    isResizing.current = true;
    document.addEventListener("mousemove", handleResizing);
    document.addEventListener("mouseup", stopResizing);
    document.addEventListener("touchmove", handleResizing);
    document.addEventListener("touchend", stopResizing);
  }, [handleResizing, stopResizing]);

  return (
    <div className="flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans select-none">
      <div
        ref={containerRef}
        className={cn(
          "flex-1 flex flex-col relative h-full max-h-full mx-auto w-full max-w-[500px] bg-white shadow-2xl overflow-hidden",
          initialAction === "sticker-upload" && "opacity-0 invisible pointer-events-none"
        )}
      >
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
          {activeTab && !isMinimized && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              style={{
                height: panelHeight,
                opacity: panelHeight < 150 ? (panelHeight - 80) / 70 : 1,
              }}
              className="bg-white/80 backdrop-blur-xl border-t border-white/20 z-30 overflow-hidden absolute bottom-[88px] left-4 right-4 rounded-[32px] shadow-[0_-10px_40px_rgba(0,0,0,0.1)] flex flex-col"
            >
              {/* 드래그 핸들러: 사용자가 패널 높이를 조절할 수 있는 영역 */}
              <div
                onMouseDown={startResizing}
                onTouchStart={startResizing}
                className="w-full h-6 flex items-center justify-center cursor-ns-resize hover:bg-gray-50/50 transition-colors group flex-shrink-0"
              >
                <div className="w-12 h-1 bg-gray-300 rounded-full group-hover:bg-gray-400 transition-colors" />
              </div>

              {/* 패널 내부 콘텐츠 */}
              <div className="p-6 pt-2 h-full overflow-y-auto scrollbar-hide">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">{activeTab}</h3>
                  <button onClick={() => setActiveTab(null)} className="p-2 rounded-full hover:bg-gray-100 transition-colors"><X size={18} className="text-gray-400" /></button>
                </div>
                {activeTab === "camera" && <SlotPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} onAddSlot={addSlot} updateOrder={updateOrder} deleteSelected={deleteSelected} />}
                {activeTab === "text" && <TextPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} fontSize={fontSize} setFontSize={setFontSize} onAddText={() => addText(fontSize)} updateOrder={updateOrder} deleteSelected={deleteSelected} updateTextProperty={updateTextProperty} />}
                {activeTab === "sticker" && <StickerPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} updateOrder={updateOrder} deleteSelected={deleteSelected} onOpenStickerModal={() => setShowStickerModal(true)} onOpenAssetCreation={(mode) => { setStickerUploadMode(mode); setShowBgRemovalModal(true); }} onAddSticker={addSticker} serverAssets={serverAssets} myStickers={myStickers} publicAssets={publicAssets} likedAssets={likedAssets} />}
                {activeTab === "draw" && <DrawPanel fabricCanvas={fabricCanvas} isDrawing={isDrawing} setIsDrawing={handleToggleDrawing} brushType={brushType} setBrushType={setBrushType} brushWidth={brushWidth} setBrushWidth={setBrushWidth} brushColor={brushColor} setBrushColor={setBrushColor} eraserMode={eraserMode} setEraserMode={setEraserMode} />}
                {activeTab === "background" && <BackgroundPanel frameColor={frameColor} setFrameColor={setFrameColor} onOpenPicker={() => setShowPicker(true)} />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 그리기 모드 미니 컨트롤러 (패널이 최소화되었을 때만 표시) */}
        <AnimatePresence>
          {activeTab === "draw" && isMinimized && (
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="absolute bottom-[104px] left-1/2 -translate-x-1/2 z-[50] flex items-center gap-4 px-5 py-3 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-white/50 w-max flex-nowrap"
            >
              <div className="flex items-center gap-2.5 pr-3 border-r border-gray-100 flex-shrink-0">
                <div
                  className="w-5 h-5 rounded-full border border-gray-100 shadow-inner flex-shrink-0"
                  style={{ backgroundColor: brushType === "eraser" ? "#ffffff" : brushColor }}
                />
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tight whitespace-nowrap">
                  {brushType === "eraser" ? "Eraser" : `${brushWidth}px`}
                </span>
              </div>

              <button
                onClick={() => {
                  setPanelHeight(300);
                  setIsMinimized(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1 hover:bg-gray-50 rounded-full transition-colors group flex-shrink-0"
              >
                <ChevronUp size={16} className="text-gray-400 group-hover:text-gray-600" />
                <span className="text-xs font-bold text-gray-500 whitespace-nowrap">설정</span>
              </button>

              <button
                onClick={() => setActiveTab(null)}
                className="flex items-center gap-1.5 px-3 py-1 bg-red-50 hover:bg-red-100 rounded-full transition-colors group flex-shrink-0"
              >
                <X size={14} className="text-red-400 group-hover:text-red-500" />
                <span className="text-xs font-bold text-red-500 whitespace-nowrap">종료</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 객체 선택 시 퀵 액션 바 (패널이 닫혀있거나 최소화되었을 때만 표시, 그리기 선은 제외) */}
        <AnimatePresence>
          {selectedObject && selectedObject.type !== "path" && activeTab !== "draw" && (!activeTab || isMinimized) && (
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="absolute bottom-[104px] left-1/2 -translate-x-1/2 z-[50] flex items-center gap-4 px-5 py-3 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-white/50 w-max flex-nowrap"
            >
              <div className="flex items-center gap-1.5 pr-3 border-r border-gray-100 flex-shrink-0">
                <button
                  onClick={() => updateOrder("up")}
                  className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                  title="맨 앞으로"
                >
                  <ArrowUp size={18} />
                </button>
                <button
                  onClick={() => updateOrder("down")}
                  className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                  title="맨 뒤로"
                >
                  <ArrowDown size={18} />
                </button>
              </div>

              <button
                onClick={cloneObject}
                className="flex items-center gap-1.5 px-3 py-1 hover:bg-gray-50 rounded-full transition-colors group flex-shrink-0"
              >
                <Copy size={16} className="text-gray-400 group-hover:text-gray-600" />
                <span className="text-xs font-bold text-gray-500 whitespace-nowrap">복제</span>
              </button>

              <button
                onClick={deleteSelected}
                className="flex items-center gap-1.5 px-3 py-1 bg-red-50 hover:bg-red-100 rounded-full transition-colors group flex-shrink-0"
              >
                <Trash2 size={16} className="text-red-400 group-hover:text-red-500" />
                <span className="text-xs font-bold text-red-500 whitespace-nowrap">삭제</span>
              </button>

              <div className="pl-1 border-l border-gray-100 flex-shrink-0">
                <button
                  onClick={() => {
                    if (fabricCanvas) {
                      fabricCanvas.discardActiveObject();
                      fabricCanvas.renderAll();
                    }
                  }}
                  className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-300 hover:text-gray-500"
                  title="선택 해제"
                >
                  <X size={18} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <nav className="bg-white/90 backdrop-blur-md border-t border-gray-100 z-40 px-6 py-4 safe-area-bottom flex items-center justify-between shrink-0">
          {[
            { id: "camera", label: "슬롯", icon: <Camera size={22} /> },
            { id: "text", label: "텍스트", icon: <Type size={22} /> },
            { id: "sticker", label: "스티커", icon: <Sticker size={22} /> },
            { id: "draw", label: "그리기", icon: <Pencil size={22} /> },
            { id: "background", label: "배경", icon: <Palette size={22} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                const isCurrentTab = activeTab === tab.id;
                setActiveTab(isCurrentTab ? null : tab.id);

                if (tab.id === "draw" && !isCurrentTab) {
                  setIsDrawing(true);
                  toggleDrawing(true, brushColor, brushWidth, brushType, frameColor);
                }
              }}
              className={cn(
                "flex flex-col items-center gap-1.5 transition-all relative px-3 py-1",
                activeTab === tab.id ? "text-[#E55737]" : "text-gray-400"
              )}
            >
              <div className={cn("transition-transform", activeTab === tab.id ? "scale-110" : "scale-100")}>{tab.icon}</div>
              <span className="font-black text-[11px]">{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <FrameRegistrationModal isOpen={showRegistration} onClose={() => setShowRegistration(false)} onRegister={handleSave} frameName={frameName} setFrameName={setFrameName} frameDesc={frameDesc} setFrameDesc={setFrameDesc} keywords={keywords} setKeywords={setKeywords} visibility={visibility as any} setVisibility={setVisibility} isRegistering={isSavingFrame} />
      <StickerBrowserModal isOpen={showStickerModal} onClose={() => setShowStickerModal(false)} myStickers={myStickers} onSelectSticker={addSticker} serverAssets={serverAssets} publicAssets={publicAssets} likedAssets={likedAssets} />
      <AssetCreationModal
        isOpen={showBgRemovalModal}
        onClose={() => {
          setShowBgRemovalModal(false);
          if (initialAction === "sticker-upload") {
            onBack();
          }
        }}
        initialAction={initialAction || undefined}
        forcedMode={stickerUploadMode}
        onStickerCreated={(url) => setMyStickers((prev) => [url, ...prev])}
        onAddStickerToCanvas={addSticker}
      />
      <FrameTypeSelector isOpen={showTypeSelector} onSelect={(type) => { setFrameType(type); setShowTypeSelector(false); }} onBack={onBack} />

      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute inset-0 z-[120] flex flex-col bg-white"
          >
            <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-20">
              <h2 className="text-lg font-bold text-raccoon-dark">등록 완료</h2>
              <button
                onClick={onGoToExplore}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
              >
                <X size={24} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center">
              <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm animate-in fade-in zoom-in duration-500 pb-10">
                <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-8 shadow-inner">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", damping: 12, stiffness: 200, delay: 0.2 }}
                  >
                    <svg className="w-12 h-12 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <motion.path
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.5, delay: 0.5 }}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={3}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </motion.div>
                </div>

                <h3 className="text-2xl font-black text-raccoon-dark mb-2">프레임 등록 완료!</h3>
                <p className="text-gray-500 text-center mb-10 leading-relaxed px-4">
                  나만의 멋진 프레임이 완성되었습니다!<br />
                  이제 이 프레임으로 사진을 찍으러 가볼까요?
                </p>

                <div className="w-full aspect-[2/3] max-w-[200px] rounded-[2rem] bg-gray-50 p-4 mb-12 shadow-sm border border-gray-100 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(#E8603C 1px, transparent 1px)", backgroundSize: "16px 16px" }} />
                  {savedFrameInfo?.url && (
                    <img src={savedFrameInfo.url} alt="registered frame" className="w-full h-full object-contain relative z-10 drop-shadow-xl" />
                  )}
                </div>

                <div className="w-full space-y-3">
                  <Button
                    onClick={() => {
                      if (savedFrameInfo) {
                        onSaveFrame(savedFrameInfo);
                      }
                    }}
                    className="w-full rounded-2xl py-8 font-black text-lg cotton-gradient text-white shadow-[0_10px_30px_rgba(232,96,60,0.3)] active:scale-95 transition-transform"
                  >
                    바로 촬영하기
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={onGoToExplore}
                    className="w-full rounded-2xl py-8 font-bold text-gray-400 hover:bg-gray-50 transition-colors"
                  >
                    탐색으로 돌아가기
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 커스텀 컬러 피커 모달 (전체 화면 기준) */}
      <AnimatePresence>
        {showPicker && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            {/* 배경 오버레이 */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPicker(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-[4px]"
            />
            
            {/* 피커 컨테이너 */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-[300px] bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/20 p-8 flex flex-col items-center"
            >
              <div className="w-full flex items-center justify-between mb-6 px-2">
                <span className="text-sm font-black text-gray-800 uppercase tracking-widest">Custom Color</span>
                <button 
                  onClick={() => setShowPicker(false)}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X size={24} className="text-gray-400" />
                </button>
              </div>

              <div className="custom-picker-wrapper w-full mb-8">
                <HexColorPicker color={frameColor} onChange={setFrameColor} />
              </div>

              <div className="w-full space-y-5">
                <div className="flex items-center gap-4 w-full bg-gray-50 p-4 rounded-3xl border border-gray-100">
                  <div 
                    className="w-12 h-12 rounded-2xl shadow-inner border-2 border-white"
                    style={{ backgroundColor: frameColor }}
                  />
                  <div className="flex flex-col flex-1">
                    <span className="text-[10px] font-bold text-[#E55737] uppercase tracking-tighter mb-1 ml-1">Hex Code</span>
                    <div className="flex items-center bg-white border-2 border-[#E55737]/30 rounded-xl px-3 py-2 transition-all focus-within:border-[#E55737] focus-within:ring-4 focus-within:ring-[#E55737]/10 group">
                      <span className="text-sm font-mono font-bold text-[#E55737] mr-1">#</span>
                      <HexColorInput 
                        color={frameColor} 
                        onChange={setFrameColor} 
                        prefixed={false}
                        className="w-full text-base font-mono font-bold text-gray-700 uppercase tracking-tight bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowPicker(false)}
                  className="w-full py-5 rounded-3xl font-black text-white bg-[#E55737] shadow-[0_10px_25px_rgba(229,87,55,0.3)] active:scale-95 transition-all flex items-center justify-center gap-2 text-lg"
                >
                  <Check size={22} strokeWidth={3} />
                  <span>색상 적용하기</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        .custom-picker-wrapper .react-colorful {
          width: 100% !important;
          height: 220px !important;
          border-radius: 2rem !important;
        }
        .custom-picker-wrapper .react-colorful__saturation {
          border-bottom: 12px solid white !important;
          border-radius: 2rem 2rem 0 0 !important;
        }
        .custom-picker-wrapper .react-colorful__hue {
          height: 16px !important;
          border-radius: 0 0 2rem 2rem !important;
        }
        .custom-picker-wrapper .react-colorful__pointer {
          width: 28px !important;
          height: 28px !important;
          border: 4px solid white !important;
          box-shadow: 0 4px 15px rgba(0,0,0,0.2) !important;
        }
      `}</style>
    </div>
  );
}
