import React, { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { X, ChevronUp } from "lucide-react";

// Components
import EditorHeader from "./components/EditorHeader";
import EditorToolbar from "./components/EditorToolbar";
import FrameCanvas from "./components/FrameCanvas";
import FrameTypeSelector from "./components/modals/FrameTypeSelector";
import FrameRegistrationModal from "./components/modals/FrameRegistrationModal";
import StickerBrowserModal from "./components/modals/StickerBrowserModal";
import AssetCreationModal from "./components/modals/AssetCreationModal";
import SlotPanel from "./components/panels/SlotPanel";
import TextPanel from "./components/panels/TextPanel";
import StickerPanel from "./components/panels/StickerPanel";
import DrawPanel from "./components/panels/DrawPanel";
import BackgroundPanel from "./components/panels/BackgroundPanel";
import ColorPickerModal from "./components/modals/ColorPickerModal";
import SaveSuccessModal from "./components/modals/SaveSuccessModal";
import EditorExitConfirmModal from "./components/modals/EditorExitConfirmModal";
import EditorHelpModal from "./components/modals/EditorHelpModal";

// Hooks
import { useEditorHistory } from "./hooks/useEditorHistory";
import { useFrameMetadata } from "./hooks/useFrameMetadata";
import { useFabricCanvas } from "./hooks/useFabricCanvas";
import { useEditorModals } from "./hooks/useEditorModals";
import { useEditorAssets } from "./hooks/useEditorAssets";
import { useEditorUI } from "./hooks/useEditorUI";
import { useEditorSave, type SavedFrameData } from "./hooks/useEditorSave";
import { useEditorShortcuts } from "./hooks/useEditorShortcuts";
import { useFabricSnap } from "./hooks/useFabricSnap";
import { useObjectAlignment } from "./hooks/useObjectAlignment";
import { usePenStraighten } from "./hooks/usePenStraighten";
import { useShapeDrawing } from "./hooks/useShapeDrawing";
import type { ShapeType, ShapeMode } from "./hooks/useCanvasObjects";
import type { EditorInitialAction } from "@/lib/editor/editorInitialAction";

export default function EditorView({
  onBack,
  onGoToExplore,
  onSaveFrame,
  initialAction,
  editingFrameData,
  returnView,
}: {
  onBack: () => void;
  onSaveFrame: (data: SavedFrameData) => void;
  onGoToExplore: () => void;
  initialAction?: EditorInitialAction;
  editingFrameData?: any | null;
  returnView?: "home" | "explore" | "mypage" | "manage-frames";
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
    remixAttributionLine,
    visibility, setVisibility,
    categoryIds, setCategoryIds,
    showRegistration, setShowRegistration,
    showTypeSelector, setShowTypeSelector,
  } = useFrameMetadata(initialAction, editingFrameData);

  const { saveToHistory, undo, redo, setHistory, canUndo, canRedo } = useEditorHistory();
  const deviceOrientation = "portrait";

  const initialOperations = useMemo(() => {
    if (!editingFrameData?.recipeJson) return undefined;
    try {
      return JSON.parse(editingFrameData.recipeJson).operations;
    } catch {
      return undefined;
    }
  }, [editingFrameData?.recipeJson]);

  const {
    fabricCanvas, canvasSize, selectedObject, initCanvas,
    addSlot, addText, addSticker, addShape, updateOrder, deleteSelected, cloneObject, updateTextProperty,
    syncTextCreationDefaults,
    isDrawing, setIsDrawing, brushColor, setBrushColor, brushWidth, setBrushWidth,
    fontSize, setFontSize
  } = useFabricCanvas({
    canvasRef, containerRef, frameType, frameColor, bgImage, deviceOrientation, saveToHistory, setHistory,
    setFrameColor,
    initialOperations
  });

  const {
    activeTab, setActiveTab, panelHeight, setPanelHeight, isMinimized, setIsMinimized,
    startResizing, handleTabChange
  } = useEditorUI();

  const {
    saveSuccess, isSavingFrame, savedFrameInfo, handleSave
  } = useEditorSave();

  const {
    showStickerModal, setShowStickerModal,
    showBgRemovalModal, setShowBgRemovalModal,
    showPicker, setShowPicker,
    stickerUploadMode, setStickerUploadMode
  } = useEditorModals(initialAction);

  const {
    myStickers, setMyStickers, serverAssets, publicAssets, likedAssets
  } = useEditorAssets();

  const [showExitConfirm, setShowExitConfirm] = useState(false);
  // 도형 도구: 활성화된 도형 타입(null = 비활성). 활성 상태에서 캔버스 드래그로 도형 생성.
  const [activeShapeTool, setActiveShapeTool] = useState<ShapeType | null>(null);
  const [shapeMode, setShapeMode] = useState<ShapeMode>("fill");
  const [isPcDevice, setIsPcDevice] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const helpAutoShownRef = useRef(false);

  // 컬러 픽커 콜백 통합 — 호출 측이 전달한 onChange를 ref에 보관.
  const [pickerColor, setPickerColor] = useState<string>("#000000");
  const pickerOnChangeRef = useRef<(c: string) => void>(() => {});

  const openColorPicker = useCallback(
    (initialColor: string, onChange: (c: string) => void) => {
      setPickerColor(initialColor);
      pickerOnChangeRef.current = onChange;
      setShowPicker(true);
    },
    [setShowPicker]
  );

  const handlePickerChange = useCallback((c: string) => {
    setPickerColor(c);
    pickerOnChangeRef.current(c);
  }, []);

  // PC(마우스 + hover 지원) 감지
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setIsPcDevice(mq.matches);
  }, []);

  // 프레임 타입 선택 모달이 닫혀 실제 편집 화면이 보일 때 단 한 번 도움말 자동 표시
  useEffect(() => {
    if (!isPcDevice || showTypeSelector || helpAutoShownRef.current) return;
    helpAutoShownRef.current = true;
    try {
      const dismissed = window.localStorage.getItem("phosom:editor:help-dismissed");
      if (!dismissed) setShowHelp(true);
    } catch {
      setShowHelp(true);
    }
  }, [isPcDevice, showTypeSelector]);

  const dismissHelp = useCallback(() => {
    setShowHelp(false);
    try {
      window.localStorage.setItem("phosom:editor:help-dismissed", "1");
    } catch {
      // ignore
    }
  }, []);

  const alignSelected = useObjectAlignment({ fabricCanvas, saveToHistory });

  useFabricSnap({ fabricCanvas, canvasSize });
  usePenStraighten({ fabricCanvas });

  // 모달이 하나라도 떠 있으면 단축키 일시정지. 모달 종류가 늘어나면 이 한 줄만 수정.
  const isAnyModalOpen =
    showRegistration ||
    showStickerModal ||
    showBgRemovalModal ||
    showPicker ||
    showExitConfirm ||
    saveSuccess ||
    showHelp;

  useEditorShortcuts({
    fabricCanvas,
    setActiveTab,
    addText,
    deleteSelected,
    cloneObject,
    undo,
    redo,
    saveToHistory,
    enabled: !isAnyModalOpen,
  });

  const exitEditorNavigate = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const fromDetail = params.get("from") === "detail";
    if (fromDetail) {
      router.back();
    } else {
      onBack();
    }
  }, [router, onBack]);

  const handleHeaderBackPress = useCallback(() => {
    if (initialAction?.startsWith("sticker-upload") || returnView === "explore") {
      onGoToExplore();
      return;
    }
    if (!canUndo) {
      exitEditorNavigate();
      return;
    }
    setShowExitConfirm(true);
  }, [initialAction, returnView, onGoToExplore, canUndo, exitEditorNavigate]);

  const confirmExitEditor = useCallback(() => {
    setShowExitConfirm(false);
    exitEditorNavigate();
  }, [exitEditorNavigate]);

  useEffect(() => {
    return initCanvas();
  }, [initCanvas]);

  useEffect(() => {
    if (activeTab !== "draw") {
      setIsDrawing(false);
      setActiveShapeTool(null);
    }
  }, [activeTab, setIsDrawing]);

  // 도형 도구 활성화 시 펜툴을 끄고, 펜툴 켤 때 도형 도구를 끔 (상호 배타)
  const handleSelectShapeTool = useCallback(
    (type: ShapeType | null) => {
      setActiveShapeTool(type);
      if (type) setIsDrawing(false);
    },
    [setIsDrawing],
  );

  const handleTogglePen = useCallback(() => {
    const nextDrawing = !isDrawing;
    setIsDrawing(nextDrawing);
    if (nextDrawing) setActiveShapeTool(null);
  }, [isDrawing, setIsDrawing]);

  useShapeDrawing({
    fabricCanvas,
    activeShapeTool,
    brushColor,
    shapeMode,
    saveToHistory,
  });

  // 캔버스에 객체를 누르거나(드래그 시작) 그리기 모드에서 펜을 누르면 패널 자동 접힘.
  useEffect(() => {
    if (!fabricCanvas) return;
    const collapse = (e: { target?: unknown }) => {
      if (e.target || fabricCanvas.isDrawingMode) setIsMinimized(true);
    };
    fabricCanvas.on("mouse:down", collapse);
    return () => {
      fabricCanvas.off("mouse:down", collapse);
    };
  }, [fabricCanvas, setIsMinimized]);

  // 객체 더블클릭 → 해당 도구 패널 자동 열기.
  useEffect(() => {
    if (!fabricCanvas) return;
    const onDblClick = (e: { target?: { type?: string; name?: string } }) => {
      const t = e.target;
      if (!t) return;
      if (t.type === "i-text" || t.type === "text") {
        setActiveTab("text");
        setIsMinimized(false);
      } else if (t.name?.startsWith("slot")) {
        setActiveTab("camera");
        setIsMinimized(false);
      } else if (t.name === "sticker") {
        setActiveTab("sticker");
        setIsMinimized(false);
      }
    };
    fabricCanvas.on("mouse:dblclick", onDblClick);
    return () => {
      fabricCanvas.off("mouse:dblclick", onDblClick);
    };
  }, [fabricCanvas, setActiveTab, setIsMinimized]);

  const onSave = () => {
    const line = remixAttributionLine?.trim();
    const composedFrameDesc =
      line
        ? frameDesc.trim()
          ? `${frameDesc.trim()}\n\n${line}`
          : line
        : frameDesc;
    handleSave({
      fabricCanvas,
      frameName,
      frameDesc: composedFrameDesc,
      frameColor,
      bgImage,
      visibility,
      categoryIds,
      editingFrameId: editingFrameData?.id,
      editingFrameShareId: editingFrameData?.shareId,
      onSuccess: () => setShowRegistration(false),
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans select-none">
      <div
        ref={containerRef}
        className="flex-1 flex flex-col relative h-full max-h-full mx-auto w-full max-w-[500px] bg-white shadow-2xl overflow-hidden"
      >
        {/* 탐색 스티커 업로드: 본문만 숨김. 모달은 형제로 두어 보이게·클릭 가능하게 */}
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-hidden",
            initialAction?.startsWith("sticker-upload") && "pointer-events-none invisible opacity-0",
          )}
        >
        <EditorHeader
          onBack={handleHeaderBackPress}
          onUndo={() => undo(fabricCanvas)} onRedo={() => redo(fabricCanvas)}
          canUndo={canUndo} canRedo={canRedo} onSave={() => setShowRegistration(true)}
          onHelp={() => setShowHelp(true)}
          showHelpButton={isPcDevice}
          deviceOrientation={deviceOrientation}
        />

        <FrameCanvas
          canvasRef={canvasRef} canvasSize={canvasSize} deviceOrientation={deviceOrientation}
          isDrawing={isDrawing}
          onOuterPaddingClick={() => {
            if (isDrawing) setIsDrawing(false);
            setActiveTab(null);
          }}
        />

        <AnimatePresence>
          {activeTab && !isMinimized && (
            <motion.div
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
              style={{ height: panelHeight, opacity: panelHeight < 150 ? (panelHeight - 80) / 70 : 1 }}
              className="bg-white/80 backdrop-blur-xl border-t border-white/20 z-30 overflow-hidden absolute bottom-[88px] left-4 right-4 rounded-[32px] shadow-[0_-10px_40px_rgba(0,0,0,0.1)] flex flex-col"
            >
              <div
                onMouseDown={startResizing} onTouchStart={startResizing}
                className="w-full h-6 flex items-center justify-center cursor-ns-resize hover:bg-gray-50/50 transition-colors group flex-shrink-0"
              >
                <div className="w-12 h-1 bg-gray-300 rounded-full group-hover:bg-gray-400 transition-colors" />
              </div>

              <div className="p-6 pt-2 h-full overflow-y-auto scrollbar-hide">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest">{activeTab}</h3>
                  <button onClick={() => setActiveTab(null)} className="p-2 rounded-full hover:bg-gray-100 transition-colors"><X size={18} className="text-gray-400" /></button>
                </div>
                {activeTab === "camera" && <SlotPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} onAddSlot={addSlot} updateOrder={updateOrder} deleteSelected={deleteSelected} />}
                {activeTab === "text" && <TextPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} fontSize={fontSize} setFontSize={setFontSize} onAddText={addText} syncTextCreationDefaults={syncTextCreationDefaults} updateOrder={updateOrder} deleteSelected={deleteSelected} updateTextProperty={updateTextProperty} onOpenColorPicker={openColorPicker} />}
                {activeTab === "sticker" && <StickerPanel fabricCanvas={fabricCanvas} selectedObject={selectedObject} updateOrder={updateOrder} deleteSelected={deleteSelected} onOpenStickerModal={() => setShowStickerModal(true)} onOpenAssetCreation={(mode) => { setStickerUploadMode(mode); setShowBgRemovalModal(true); }} onAddSticker={addSticker} serverAssets={serverAssets} myStickers={myStickers} publicAssets={publicAssets} likedAssets={likedAssets} />}
                {activeTab === "draw" && (
                  <DrawPanel
                    brushWidth={brushWidth}
                    setBrushWidth={setBrushWidth}
                    brushColor={brushColor}
                    setBrushColor={setBrushColor}
                    onOpenPicker={() => openColorPicker(brushColor, setBrushColor)}
                    isDrawing={isDrawing}
                    onTogglePen={handleTogglePen}
                    activeShapeTool={activeShapeTool}
                    onSelectShapeTool={handleSelectShapeTool}
                    shapeMode={shapeMode}
                    setShapeMode={setShapeMode}
                  />
                )}
                {activeTab === "background" && (
                  <BackgroundPanel
                    frameColor={frameColor}
                    setFrameColor={setFrameColor}
                    onOpenPicker={() => openColorPicker(frameColor, setFrameColor)}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTab === "draw" && isMinimized && (
            <motion.div
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              className="absolute bottom-[104px] left-1/2 -translate-x-1/2 z-[50] flex w-max flex-nowrap items-center gap-4 rounded-full border border-white/50 bg-white/95 px-5 py-3 shadow-2xl backdrop-blur-md"
            >
              <div className="flex flex-shrink-0 items-center gap-2.5 border-r border-gray-100 pr-3">
                <div className="h-5 w-5 flex-shrink-0 rounded-full border border-gray-100 shadow-inner" style={{ backgroundColor: brushColor }} />
                <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-tight text-gray-400">{brushWidth}px</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPanelHeight(300);
                  setIsMinimized(false);
                }}
                className="group flex flex-shrink-0 items-center gap-1.5 rounded-full px-3 py-1 transition-colors hover:bg-gray-50"
              >
                <ChevronUp size={16} className="text-gray-400 group-hover:text-gray-600" />
                <span className="whitespace-nowrap text-xs font-bold text-gray-500">설정</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(null)}
                className="group flex flex-shrink-0 items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 transition-colors hover:bg-red-100"
              >
                <X size={14} className="text-red-400 group-hover:text-red-500" />
                <span className="whitespace-nowrap text-xs font-bold text-red-500">종료</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* draw 외 탭이 자동 접힘 상태일 때 다시 펼칠 수 있는 작은 floating 버튼 */}
        <AnimatePresence>
          {activeTab && activeTab !== "draw" && isMinimized && (
            <motion.button
              type="button"
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              onClick={() => {
                setPanelHeight(300);
                setIsMinimized(false);
              }}
              className="absolute bottom-[104px] left-1/2 -translate-x-1/2 z-[50] flex items-center gap-1.5 rounded-full border border-white/50 bg-white/95 px-4 py-2 shadow-2xl backdrop-blur-md transition-colors hover:bg-white"
            >
              <ChevronUp size={16} className="text-gray-500" />
              <span className="whitespace-nowrap text-xs font-bold text-gray-700">패널 펼치기</span>
            </motion.button>
          )}
        </AnimatePresence>

        <EditorToolbar
          activeTab={activeTab}
          onTabChange={(id) => handleTabChange(id, setIsDrawing, activeTab)}
          selectedObject={selectedObject} isMinimized={isMinimized}
          onUpdateOrder={updateOrder} onClone={cloneObject} onDelete={deleteSelected}
          onAlign={alignSelected}
          onDeselect={() => {
            fabricCanvas?.discardActiveObject();
            fabricCanvas?.renderAll();
          }}
        />
        </div>
        <EditorHelpModal isOpen={showHelp} onClose={dismissHelp} />
        <EditorExitConfirmModal
          isOpen={showExitConfirm}
          onCancel={() => setShowExitConfirm(false)}
          onConfirm={confirmExitEditor}
        />
        <FrameRegistrationModal
          isOpen={showRegistration}
          onClose={() => setShowRegistration(false)}
          onRegister={onSave}
          frameName={frameName}
          setFrameName={setFrameName}
          frameDesc={frameDesc}
          setFrameDesc={setFrameDesc}
          categoryIds={categoryIds}
          setCategoryIds={setCategoryIds}
          visibility={visibility as any}
          setVisibility={setVisibility}
          isRegistering={isSavingFrame}
          mode={editingFrameData?.id != null ? "edit" : "register"}
          fixedAttributionLine={remixAttributionLine}
        />
        <StickerBrowserModal isOpen={showStickerModal} onClose={() => setShowStickerModal(false)} myStickers={myStickers} onSelectSticker={addSticker} serverAssets={serverAssets} publicAssets={publicAssets} likedAssets={likedAssets} />
        <AssetCreationModal
          isOpen={showBgRemovalModal} onClose={() => { setShowBgRemovalModal(false); if (initialAction?.startsWith("sticker-upload")) onBack(); }}
          initialAction={initialAction || undefined} forcedMode={stickerUploadMode}
          onStickerCreated={(url) => setMyStickers((prev) => [url, ...prev])} onAddStickerToCanvas={addSticker}
        />
        <FrameTypeSelector isOpen={showTypeSelector} onSelect={(type) => { setFrameType(type); setShowTypeSelector(false); }} onBack={onBack} />
        <SaveSuccessModal isOpen={saveSuccess} savedFrameInfo={savedFrameInfo} onShoot={onSaveFrame} onGoToExplore={onGoToExplore} />
        <ColorPickerModal
          isOpen={showPicker}
          onClose={() => setShowPicker(false)}
          color={pickerColor}
          onChange={handlePickerChange}
        />
      </div>
    </div>
  );
}
