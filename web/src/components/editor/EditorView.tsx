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
  const [savedFrameInfo, setSavedFrameInfo] = useState<SavedFrameData | null>(null);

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
    if (!fabricCanvas) return;

    try {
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
    }
  };

  // 패널 높이 조절을 위한 상태 및 로직
  const [panelHeight, setPanelHeight] = useState(300); // 기본 높이
  const isResizing = useRef(false);

  const startResizing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    isResizing.current = true;
    document.addEventListener("mousemove", handleResizing);
    document.addEventListener("mouseup", stopResizing);
    document.addEventListener("touchmove", handleResizing);
    document.addEventListener("touchend", stopResizing);
  }, []);

  const stopResizing = useCallback(() => {
    isResizing.current = false;
    document.removeEventListener("mousemove", handleResizing);
    document.removeEventListener("mouseup", stopResizing);
    document.removeEventListener("touchmove", handleResizing);
    document.removeEventListener("touchend", stopResizing);
  }, []);

  const handleResizing = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isResizing.current) return;

    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    // 하단 네비게이션 높이(88px)와 여백(16px)을 고려하여 높이 계산
    const newHeight = window.innerHeight - clientY - 104;

    // [수정] 최소 높이는 150px로 유지하되, 최대 높이를 화면의 70%에서 45%로 낮추었습니다.
    // 캔버스(미리보기) 영역이 항상 충분히 보이도록 하기 위한 조치입니다.
    if (newHeight > 150 && newHeight < window.innerHeight * 0.45) {
      setPanelHeight(newHeight);
    }
  }, []);

  return (
    <div className="flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans">
      <div
        ref={containerRef}
        className={cn(
          "flex-1 flex flex-col relative h-full mx-auto w-full max-w-[500px] bg-white shadow-2xl",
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
          {activeTab && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              style={{ height: panelHeight }}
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

              {/* 패널 내부 콘텐츠: 높이가 낮아지면 스크롤이 생기도록 설정 */}
              <div className="p-6 pt-2 h-full overflow-y-auto scrollbar-hide">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">{activeTab}</h3>
                  <button onClick={() => setActiveTab(null)} className="p-2 rounded-full hover:bg-gray-100 transition-colors"><X size={18} className="text-gray-400" /></button>
                </div>
                {activeTab === "image" && <ImagePanel fabricCanvas={fabricCanvas} frameType={frameType} canvasSize={canvasSize} />}
                {activeTab === "camera" && <SlotPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} onAddSlot={addSlot} updateOrder={updateOrder} />}
                {activeTab === "text" && <TextPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} fontSize={fontSize} setFontSize={setFontSize} onAddText={() => addText(fontSize)} updateOrder={updateOrder} deleteSelected={deleteSelected} updateTextProperty={updateTextProperty} />}
                {activeTab === "sticker" && <StickerPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} updateOrder={updateOrder} deleteSelected={deleteSelected} onOpenStickerModal={() => setShowStickerModal(true)} onOpenAssetCreation={(mode) => { setStickerUploadMode(mode); setShowBgRemovalModal(true); }} onAddSticker={addSticker} serverAssets={serverAssets} myStickers={myStickers} publicAssets={publicAssets} likedAssets={likedAssets} />}
                {activeTab === "draw" && <DrawPanel fabricCanvas={fabricCanvas} isDrawing={isDrawing} setIsDrawing={handleToggleDrawing} brushType={brushType} setBrushType={setBrushType} brushWidth={brushWidth} setBrushWidth={setBrushWidth} brushColor={brushColor} setBrushColor={setBrushColor} eraserMode={eraserMode} setEraserMode={setEraserMode} />}
                {activeTab === "background" && <BackgroundPanel bgImage={bgImage} setBgImage={setBgImage} frameColor={frameColor} setFrameColor={setFrameColor} />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 
            하단 네비게이션바: 
            브라우저 너비만큼 늘어지지 않게 중앙 컨테이너 너비 안에서만 꽉 차도록 설정합니다.
            가로 모드 시 좌측으로 이동하던 로직을 제거했습니다.
        */}
        <nav className="bg-white/90 backdrop-blur-md border-t border-gray-100 z-40 px-6 py-4 pb-8 flex items-center justify-between">
          {[
            { id: "image", label: "사진첩", icon: <ImageIcon size={22} /> },
            { id: "camera", label: "슬롯", icon: <Square size={22} /> },
            { id: "text", label: "텍스트", icon: <Type size={22} /> },
            { id: "sticker", label: "스티커", icon: <Sticker size={22} /> },
            { id: "draw", label: "그리기", icon: <Pencil size={22} /> },
            { id: "background", label: "배경", icon: <Plus className="rotate-45" size={22} /> },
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
                // When clicking other tabs, the useEffect handles turning off isDrawing automatically.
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

      <FrameRegistrationModal isOpen={showRegistration} onClose={() => setShowRegistration(false)} onRegister={handleSave} frameName={frameName} setFrameName={setFrameName} frameDesc={frameDesc} setFrameDesc={setFrameDesc} keywords={keywords} setKeywords={setKeywords} visibility={visibility} setVisibility={setVisibility} />
      <StickerBrowserModal isOpen={showStickerModal} onClose={() => setShowStickerModal(false)} myStickers={myStickers} onSelectSticker={addSticker} serverAssets={serverAssets} publicAssets={publicAssets} likedAssets={likedAssets} />
      <AssetCreationModal
        isOpen={showBgRemovalModal}
        onClose={() => {
          setShowBgRemovalModal(false);
          if (initialAction === "sticker-upload") {
            onBack();
          }
        }}
        initialAction={initialAction}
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
    </div>
  );
}
