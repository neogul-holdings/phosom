import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import {
  Canvas,
  Rect,
  IText,
  FabricImage,
  Object as FabricObject,
  PencilBrush,
  Control,
  controlsUtils,
  Shadow,
  util,
} from "fabric";
import { motion, AnimatePresence } from "motion/react";
import {
  Type,
  Image as ImageIcon,
  Sticker,
  Layers,
  Camera,
  Trash2,
  Plus,
  Square,
  ArrowUp,
  ArrowDown,
  X,
  Pencil,
  Eraser,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { cn } from "@/lib/utils";
import { STICKERS, FRAME_COLORS, FRAME_TYPES } from "./constants";
import type { FrameType } from "./constants";
import FrameTypeSelector from "./components/FrameTypeSelector";
import FrameRegistrationModal from "./components/FrameRegistrationModal";
import StickerBrowserModal from "./components/StickerBrowserModal";
import AssetCreationModal from "./components/AssetCreationModal";

export default function EditorView({
  onBack,
  onSaveFrame,
  initialAction,
  shots = [],
}: {
  onBack: () => void;
  onSaveFrame: (data: {
    url: string;
    type: any;
    backgroundColor: string;
    backgroundImage?: string;
  }) => void;
  initialAction?: "sticker-upload" | null;
  shots?: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fabricCanvas, setFabricCanvas] = useState<Canvas | null>(null);
  const fabricCanvasRef = useRef<Canvas | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [frameColor, setFrameColor] = useState("#FFFFFF");
  const [bgImage, setBgImage] = useState<string | null>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const [frameType, setFrameType] = useState(FRAME_TYPES[0]);
  const [showTypeSelector, setShowTypeSelector] = useState(!initialAction);
  const [selectedStyle, setSelectedStyle] = useState<
    "blank" | "polaroid" | "multishot" | null
  >(null);
  const [selectedOrientation, setSelectedOrientation] = useState<
    "portrait" | "landscape"
  >("portrait");
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(40);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#000000");
  const [brushWidth, setBrushWidth] = useState(5);
  const [brushType, setBrushType] = useState<"pen" | "pencil" | "eraser">(
    "pen",
  );
  const [eraserMode, setEraserMode] = useState<"stroke" | "area">("stroke");
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(
    null,
  );
  const [keywords, setKeywords] = useState<string[]>([
    "러블리",
    "시크",
    "봄",
    "네컷",
    "감성",
    "빈티지",
  ]);
  const [showRegistration, setShowRegistration] = useState(false);
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showBgRemovalModal, setShowBgRemovalModal] = useState(
    initialAction === "sticker-upload",
  );
  const [deviceOrientation, setDeviceOrientation] = useState<
    "portrait" | "landscape"
  >("portrait");

  useEffect(() => {
    if (initialAction === "sticker-upload") {
      setShowTypeSelector(false);
      setShowBgRemovalModal(true);
    }
  }, [initialAction]);

  // Device orientation tracking
  useEffect(() => {
    const updateOrientation = () => {
      setDeviceOrientation(
        window.innerWidth > window.innerHeight ? "landscape" : "portrait",
      );
    };

    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);

    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
    };
  }, []);

  const [myStickers, setMyStickers] = useState<string[]>([]);
  const [frameName, setFrameName] = useState("");
  const [frameDesc, setFrameDesc] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const isInternalChangeRef = useRef(false);

  // Update orientation when frame type changes - REMOVED AUTO-FLIP
  useEffect(() => {
    // We don't want to auto-flip the frames anymore. 
    // The frames should preserve their intrinsic aspect ratio.
  }, [frameType.id]);

  const saveToHistory = useCallback(() => {
    if (isInternalChangeRef.current) return;
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    // Include custom properties like 'name' which are critical for our logic
    const json = JSON.stringify(
      canvas.toObject([
        "name",
        "selectable",
        "evented",
        "hasControls",
        "hasBorders",
        "rx",
        "ry",
        "stroke",
        "strokeWidth",
        "strokeDashArray",
      ]),
    );
    setHistory((prev) => {
      const newHistory = [...prev, json];
      if (newHistory.length > 20) newHistory.shift();
      return newHistory;
    });
    setRedoStack([]);
  }, []);

  const undo = () => {
    if (!fabricCanvas || history.length <= 1) return;
    isInternalChangeRef.current = true;
    const current = history[history.length - 1];
    const prev = history[history.length - 2];

    setRedoStack((stack) => [...stack, current]);
    setHistory((h) => h.slice(0, -1));

    fabricCanvas.loadFromJSON(prev).then(() => {
      fabricCanvas.requestRenderAll();
      setTimeout(() => {
        isInternalChangeRef.current = false;
      }, 50);
    });
  };

  const redo = () => {
    if (!fabricCanvas || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];

    setRedoStack((stack) => stack.slice(0, -1));
    setHistory((h) => [...h, next]);

    fabricCanvas.loadFromJSON(next).then(() => {
      fabricCanvas.renderAll();
    });
  };



  useEffect(() => {
    // Custom delete control
    const deleteIcon =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23ff4d4d' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cline x1='18' y1='6' x2='6' y2='18'%3E%3C/line%3E%3Cline x1='6' y1='6' x2='18' y2='18'%3E%3C/line%3E%3C/svg%3E";
    const img = document.createElement("img");
    img.src = deleteIcon;

    const deleteObject = (eventData: any, transform: any) => {
      const target = transform.target;
      const canvas = target.canvas;
      canvas.remove(target);
      canvas.requestRenderAll();
      return true;
    };

    const renderDeleteIcon = (
      ctx: CanvasRenderingContext2D,
      left: number,
      top: number,
      styleOverride: any,
      fabricObject: any,
    ) => {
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
  }, []);

  const initCanvas = useCallback(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const isLandscape = deviceOrientation === "landscape";
    const padding = isLandscape ? 60 : 40;
    const headerHeight = isLandscape ? 0 : 64;
    const footerHeight = isLandscape ? 0 : 320;
    const activeMenuWidth = isLandscape ? 480 : 0;

    const availableWidth =
      containerRef.current.clientWidth - activeMenuWidth - padding * 2;
    const availableHeight =
      window.innerHeight - headerHeight - footerHeight - padding * 2;

    const isLandscapeFrame = frameType.ratio < 1;
    const isDeviceLandscape = deviceOrientation === "landscape";
    
    // The ratio is height/width. 
    // classic-4 is 3.2 (height is 3.2x width)
    // 16:9 is 0.5625 (height is 0.56x width)
    let ratio = frameType.ratio;

    // If we are in landscape orientation, we usually want to design 
    // the frame as it fits best. But user wants specific landscape layout.
    // Let's just trust the ratio of the frame type.
    
    let displayWidth = Math.min(
      availableWidth,
      frameType.id === "classic-4" ? 240 : 380,
    );
    let displayHeight = displayWidth * ratio;

    if (displayHeight > availableHeight) {
      displayHeight = availableHeight;
      displayWidth = displayHeight / ratio;
    }

    setCanvasSize({ width: displayWidth, height: displayHeight });

    const canvas = new Canvas(canvasRef.current, {
      width: displayWidth,
      height: displayHeight,
      selection: true,
      preserveObjectStacking: true,
      backgroundColor: bgImage ? "" : frameColor,
      perPixelTargeting: true, // Improved selection accuracy
      targetFindTolerance: 4,
    });

    // Use ratio-based constraints from frameType for generic calculation
    const px = frameType.paddingX ?? 0.06;
    const py = frameType.paddingY ?? 0.06;
    const gap = frameType.gap ?? 0.06;
    const footer = frameType.footer ?? 0.15;
    const slots = frameType.slots || 1;
    const layout = (frameType as any).layout || "vertical";

    if (layout === "grid") {
      const cols = 2;
      const rows = Math.ceil(slots / cols);
      const gridSlotWidth =
        (displayWidth * (1 - 2 * px) - (cols - 1) * displayWidth * gap) / cols;
      const gridSlotHeight =
        (displayHeight * (1 - footer - 2 * py) -
          (rows - 1) * displayHeight * gap) /
        rows;

      for (let i = 0; i < slots; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const slotX =
          displayWidth * px +
          col * (gridSlotWidth + displayWidth * gap) +
          gridSlotWidth / 2;
        const slotY =
          displayHeight * py +
          row * (gridSlotHeight + displayHeight * gap) +
          gridSlotHeight / 2;

        const slot = new Rect({
          left: slotX,
          top: slotY,
          width: gridSlotWidth,
          height: gridSlotHeight,
          fill: "rgba(0, 0, 0, 0.05)",
          selectable: true,
          name: `slot-${i}`,
          rx: 4,
          ry: 4,
          originX: "center",
          originY: "center",
          stroke: "rgba(0, 0, 0, 0.1)",
          strokeWidth: 2,
          strokeDashArray: [5, 5],
          uniScaleTransform: true,
          lockUniScaling: false,
        });
        canvas.add(slot);
      }
    } else if (layout === "horizontal") {
      const slotWidth =
        (displayWidth * (1 - 2 * px) - (slots - 1) * displayWidth * gap) /
        slots;
      const slotHeight = displayHeight * (1 - footer - 2 * py);

      for (let i = 0; i < slots; i++) {
        const slotX =
          displayWidth * px +
          i * (slotWidth + displayWidth * gap) +
          slotWidth / 2;
        const slotY = displayHeight * py + slotHeight / 2;

        const slot = new Rect({
          left: slotX,
          top: slotY,
          width: slotWidth,
          height: slotHeight,
          fill: "rgba(0, 0, 0, 0.05)",
          selectable: true,
          name: `slot-${i}`,
          rx: 4,
          ry: 4,
          originX: "center",
          originY: "center",
          stroke: "rgba(0, 0, 0, 0.1)",
          strokeWidth: 2,
          strokeDashArray: [5, 5],
          uniScaleTransform: true,
          lockUniScaling: false,
        });
        canvas.add(slot);
      }
    } else {
      const slotWidth = displayWidth * (1 - 2 * px);
      const slotHeight =
        (displayHeight * (1 - footer - 2 * py) -
          (slots - 1) * displayHeight * gap) /
        slots;

      for (let i = 0; i < slots; i++) {
        const slotX = displayWidth / 2;
        const slotY =
          displayHeight * py +
          i * (slotHeight + displayHeight * gap) +
          slotHeight / 2;

        const slot = new Rect({
          left: slotX,
          top: slotY,
          width: slotWidth,
          height: slotHeight,
          fill: "rgba(0, 0, 0, 0.05)",
          selectable: true,
          name: `slot-${i}`,
          rx:
            frameType.category === "polaroid" || frameType.category === "none"
              ? 0
              : 4,
          ry:
            frameType.category === "polaroid" || frameType.category === "none"
              ? 0
              : 4,
          originX: "center",
          originY: "center",
          stroke:
            frameType.category === "none" || frameType.category === "polaroid"
              ? "#000000"
              : "rgba(0, 0, 0, 0.1)",
          strokeWidth: 2,
          strokeDashArray: [10, 5],
          uniScaleTransform: true,
          lockUniScaling: false,
        });
        canvas.add(slot);
      }
    }

    const hideText = frameType.id.startsWith("none") || 
                    frameType.category === "polaroid" ||
                    frameType.id === "classic-1-4" || 
                    frameType.id === "square-4" || 
                    frameType.id === "classic-4-1";

    if (!hideText) {
      const slotFooterHeight = displayHeight * footer;
      const defaultText = new IText("Pho-Som", {
        left: displayWidth / 2,
        top: displayHeight - slotFooterHeight / 2,
        fontFamily: "Comic Sans MS",
        fontSize: displayWidth * 0.1,
        fontWeight: "bold",
        textAlign: "center",
        fill: "#000000",
        originX: "center",
        originY: "center",
        selectable: true,
        name: "footer-text",
      });
      canvas.add(defaultText);
    }

    canvas.on("path:created", (e: any) => {
      const path = e.path;
      path.set({
        name: "drawing",
        selectable: true,
        hasControls: true,
        hasBorders: true,
      });
    });

    canvas.on("selection:created", (e) => {
      const obj = e.selected?.[0];
      setSelectedObject(obj || null);
      if (obj && obj.type === "i-text" && (obj as any).name !== "sticker") {
        setFontSize((obj as IText).fontSize || 40);
      }
      // Don't switch tab if it's a drawing
      if (obj && (obj as any).name === "drawing") {
        // Keep current tab or set to null if it was something else
        if (activeTab !== "draw") setActiveTab(null);
      }
    });
    canvas.on("selection:updated", (e) => {
      const obj = e.selected?.[0];
      setSelectedObject(obj || null);
      if (obj && obj.type === "i-text" && (obj as any).name !== "sticker") {
        setFontSize((obj as IText).fontSize || 40);
      }
      if (obj && (obj as any).name === "drawing") {
        if (activeTab !== "draw") setActiveTab(null);
      }
    });
    canvas.on("selection:cleared", () => {
      setSelectedObject(null);
    });

    canvas.on("object:added", saveToHistory);
    canvas.on("object:modified", saveToHistory);
    canvas.on("object:removed", saveToHistory);

    fabricCanvasRef.current = canvas;
    setFabricCanvas(canvas);

    // Initial history save
    const initialJson = JSON.stringify(
      canvas.toObject([
        "name",
        "selectable",
        "evented",
        "hasControls",
        "hasBorders",
        "rx",
        "ry",
        "stroke",
        "strokeWidth",
        "strokeDashArray",
      ]),
    );
    setHistory([initialJson]);

    canvas.renderAll();
    return canvas;
  }, [frameType, selectedOrientation]);

  useEffect(() => {
    const setup = async () => {
      if (fabricCanvasRef.current) {
        const oldCanvas = fabricCanvasRef.current;
        fabricCanvasRef.current = null;
        setFabricCanvas(null);
        try {
          await oldCanvas.dispose();
        } catch (e) {
          console.error("Error disposing canvas:", e);
        }
      }

      if (canvasRef.current) {
        initCanvas();
      }
    };

    setup();
    window.addEventListener("resize", setup);
    return () => {
      window.removeEventListener("resize", setup);
      if (fabricCanvasRef.current) {
        const canvas = fabricCanvasRef.current;
        fabricCanvasRef.current = null;
        setFabricCanvas(null);
        canvas.dispose();
      }
    };
  }, [initCanvas]);

  useEffect(() => {
    if (fabricCanvas) {
      fabricCanvas.set({ backgroundColor: bgImage ? "" : frameColor });
      const footerText = fabricCanvas
        .getObjects()
        .find((obj) => obj.name === "footer-text") as IText;
      if (footerText) {
        footerText.set(
          "fill",
          frameColor === "#FFFFFF" ||
            frameColor === "#FFF9C4" ||
            frameColor === "#B2F2BB"
            ? "#000000"
            : "#FFFFFF",
        );
      }

      // Setup drawing brush
      if (isDrawing) {
        if (!fabricCanvas.freeDrawingBrush) {
          fabricCanvas.freeDrawingBrush = new PencilBrush(fabricCanvas);
        }

        const brush = fabricCanvas.freeDrawingBrush as PencilBrush;

        if (brushType === "pen") {
          brush.color = brushColor;
          brush.width = brushWidth;
          brush.shadow = null;
          brush.decimate = 0;
        } else if (brushType === "pencil") {
          // Pencil effect: semi-transparent, slight shadow, and decimated path for "raw" look
          let pencilColor = brushColor;
          const alpha = "66"; // ~0.4 opacity for pencil
          if (pencilColor.length === 7 && pencilColor.startsWith("#")) {
            pencilColor = pencilColor + alpha;
          }

          brush.color = pencilColor;
          brush.width = brushWidth * 0.6;
          brush.decimate = 2; // Makes the path slightly more jagged/raw
          brush.shadow = new Shadow({
            blur: 1,
            offsetX: 0.5,
            offsetY: 0.5,
            affectStroke: true,
            color: pencilColor,
          });
        } else if (brushType === "eraser") {
          // Eraser logic is handled via events if not using drawing mode
          // But if we use drawing mode for eraser, it's just painting with background
          brush.color = frameColor;
          brush.width = brushWidth * 2;
          brush.shadow = null;
          brush.decimate = 0;
        }
      }

      // If eraser mode is active, we might want to disable drawing mode to allow clicking/selecting
      if (isDrawing && brushType === "eraser") {
        fabricCanvas.isDrawingMode = false;
        fabricCanvas.selection = eraserMode === "area";

        // In eraser mode, only drawings should be targetable to avoid deleting slots/stickers accidentally
        fabricCanvas.getObjects().forEach((obj) => {
          if ((obj as any).name === "drawing") {
            obj.selectable = eraserMode === "area";
            obj.evented = true;
          } else {
            obj.selectable = false;
            obj.evented = eraserMode !== "stroke"; // Allow clicking through to drawings if needed, but usually drawings are on top
          }
        });

        fabricCanvas.defaultCursor =
          eraserMode === "stroke" ? "crosshair" : "default";
      } else {
        fabricCanvas.isDrawingMode = isDrawing;
        fabricCanvas.selection = !isDrawing;

        // Restore normal selectability
        fabricCanvas.getObjects().forEach((obj) => {
          obj.selectable = true;
          obj.evented = true;
        });

        fabricCanvas.defaultCursor = "default";
      }

      fabricCanvas.renderAll();
    }
  }, [
    frameColor,
    bgImage,
    fabricCanvas,
    isDrawing,
    brushColor,
    brushWidth,
    brushType,
    eraserMode,
  ]);

  useEffect(() => {
    if (!fabricCanvas) return;

    const handleMouseDown = (e: any) => {
      if (
        brushType === "eraser" &&
        eraserMode === "stroke" &&
        e.target &&
        (e.target as any).name === "drawing"
      ) {
        fabricCanvas.remove(e.target);
        fabricCanvas.renderAll();
      }
    };

    const handleSelection = (e: any) => {
      if (brushType === "eraser" && eraserMode === "area") {
        const selected = e.selected || fabricCanvas.getActiveObjects();
        const drawingsToDelete = selected.filter(
          (obj: any) => obj.name === "drawing",
        );
        if (drawingsToDelete.length > 0) {
          fabricCanvas.remove(...drawingsToDelete);
          fabricCanvas.discardActiveObject();
          fabricCanvas.renderAll();
        }
      }
    };

    fabricCanvas.on("mouse:down", handleMouseDown);
    fabricCanvas.on("selection:created", handleSelection);
    fabricCanvas.on("selection:updated", handleSelection);

    return () => {
      fabricCanvas.off("mouse:down", handleMouseDown);
      fabricCanvas.off("selection:created", handleSelection);
      fabricCanvas.off("selection:updated", handleSelection);
    };
  }, [fabricCanvas, brushType, eraserMode]);

  const addSlot = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    const slot = new Rect({
      left: canvas.width! / 2,
      top: canvas.height! / 2,
      width: canvas.width! * 0.4,
      height: canvas.width! * 0.5,
      fill: "rgba(255, 255, 255, 0.2)",
      selectable: true,
      name: `slot-${Date.now()}`,
      rx: 4,
      ry: 4,
      originX: "center",
      originY: "center",
      stroke: "#FFFFFF",
      strokeWidth: 2,
      strokeDashArray: [5, 5],
      uniScaleTransform: true,
      lockUniScaling: false,
    });

    canvas.add(slot);
    canvas.setActiveObject(slot);
    canvas.requestRenderAll();
    setActiveTab(null);
  };

  const updateSlotShape = (shape: "rect" | "circle") => {
    if (
      !fabricCanvas ||
      !selectedObject ||
      !selectedObject.name?.startsWith("slot")
    )
      return;
    const obj = selectedObject as Rect;
    if (shape === "circle") {
      obj.set({
        rx: (obj.width! * obj.scaleX!) / 2,
        ry: (obj.height! * obj.scaleY!) / 2,
      });
    } else {
      obj.set({ rx: 4, ry: 4 });
    }
    fabricCanvas.renderAll();
  };

  const updateOrder = (direction: "up" | "down") => {
    if (!fabricCanvas || !selectedObject) return;
    if (direction === "up") {
      fabricCanvas.bringObjectForward(selectedObject);
    } else {
      fabricCanvas.sendObjectBackwards(selectedObject);
    }
    fabricCanvas.renderAll();
  };

  const addText = () => {
    if (!fabricCanvas) return;
    const text = new IText("Pho-Som", {
      left: fabricCanvas.width! / 2,
      top: fabricCanvas.height! / 2,
      fontFamily: "Comic Sans MS",
      fontSize: fontSize,
      fill: "#000000",
      originX: "center",
    });
    fabricCanvas.add(text);
    fabricCanvas.setActiveObject(text);
    setActiveTab(null);
  };

  useEffect(() => {
    if (fabricCanvas) {
      const activeObject = fabricCanvas.getActiveObject();
      if (activeObject && activeObject.type === "i-text") {
        (activeObject as IText).set("fontSize", fontSize);
        fabricCanvas.renderAll();
      }
    }
  }, [fontSize, fabricCanvas]);

  const addSticker = (content: string) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    // Check if it's an emoji (not a URL)
    if (
      !content.startsWith("http") &&
      !content.startsWith("data:") &&
      !content.startsWith("blob:")
    ) {
      const text = new IText(content, {
        left: canvas.width! / 2,
        top: canvas.height! / 2,
        fontSize: 60,
        originX: "center",
        originY: "center",
        name: "sticker",
        selectable: true,
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      canvas.requestRenderAll();
      return;
    }

    // Ensure we use the latest canvas instance
    FabricImage.fromURL(content, { crossOrigin: "anonymous" })
      .then((img) => {
        const currentCanvas = fabricCanvasRef.current;
        if (!currentCanvas) return;

        // Ensure objectCaching is false to prevent clipping on scaled objects
        img.set({
          originX: "center",
          originY: "center",
          left: currentCanvas.width! / 2,
          top: currentCanvas.height! / 2,
          objectCaching: false,
          name: "sticker",
          cornerStyle: "circle",
          transparentCorners: false,
          cornerColor: "#FF7EB3",
          cornerStrokeColor: "#FFFFFF",
          borderColor: "#FF7EB3",
          padding: 0,
          strokeWidth: 0,
          selectable: true,
          evented: true,
          visible: true,
        });

        const scale = Math.min(
          (currentCanvas.width! * 0.5) / img.width,
          (currentCanvas.height! * 0.5) / img.height,
          0.6,
        );
        img.scale(scale);

        currentCanvas.add(img);
        currentCanvas.calcOffset();
        img.setCoords();
        currentCanvas.bringObjectToFront(img);
        currentCanvas.setActiveObject(img);
        currentCanvas.requestRenderAll();
      })
      .catch((err) => {
        console.error("Error loading sticker:", err);
        // Fallback without crossOrigin
        FabricImage.fromURL(content).then((imgFallback) => {
          const fallbackCanvas = fabricCanvasRef.current;
          if (!fallbackCanvas) return;
          imgFallback.set({
            originX: "center",
            originY: "center",
            left: fallbackCanvas.width! / 2,
            top: fallbackCanvas.height! / 2,
            objectCaching: false,
            name: "sticker",
            cornerStyle: "circle",
            transparentCorners: false,
            cornerColor: "#FF7EB3",
            cornerStrokeColor: "#FFFFFF",
            borderColor: "#FF7EB3",
            padding: 0,
            strokeWidth: 0,
            selectable: true,
            evented: true,
            visible: true,
          });
          const scaleFallback = Math.min(
            (fallbackCanvas.width! * 0.5) / imgFallback.width,
            (fallbackCanvas.height! * 0.5) / imgFallback.height,
            0.6,
          );
          imgFallback.scale(scaleFallback);
          fallbackCanvas.add(imgFallback);
          fallbackCanvas.calcOffset();
          imgFallback.setCoords();
          fallbackCanvas.bringObjectToFront(imgFallback);
          fallbackCanvas.setActiveObject(imgFallback);
          fallbackCanvas.requestRenderAll();
        });
      });
  };

  const deleteSelected = () => {
    if (!fabricCanvas) return;
    const activeObjects = fabricCanvas.getActiveObjects();
    fabricCanvas.remove(...activeObjects);
    fabricCanvas.discardActiveObject();
    fabricCanvas.renderAll();
  };

  const undoDrawing = () => {
    if (!fabricCanvas) return;
    const objects = fabricCanvas.getObjects();
    const lastDrawing = [...objects]
      .reverse()
      .find((o) => o.name === "drawing");
    if (lastDrawing) {
      fabricCanvas.remove(lastDrawing);
      fabricCanvas.requestRenderAll();
    }
  };

  const toggleDrawing = () => {
    if (!fabricCanvas) return;
    const newDrawingMode = !isDrawing;
    setIsDrawing(newDrawingMode);
    if (newDrawingMode) {
      setActiveTab("draw");
    } else {
      setActiveTab(null);
    }
  };

  // Add/Remove slot labels for camera tab preview
  useEffect(() => {
    if (!fabricCanvas) return;

    // Temporarily disable history saving during guide label manipulation
    isInternalChangeRef.current = true;

    const slots = fabricCanvas
      .getObjects()
      .filter((o) => o.name?.startsWith("slot") && !o.name?.includes("label"));
    const labels = fabricCanvas
      .getObjects()
      .filter((o) => o.name?.startsWith("slot-guide-label"));

    if (activeTab === "camera") {
      // Add labels if not already present
      slots.forEach((slot, i) => {
        // Also set slot border to dashed
        slot.set({
          stroke: "#E55737",
          strokeDashArray: [10, 5],
          strokeWidth: 2,
        });
      });
    } else {
      // Remove labels and restore slot style
      labels.forEach((l) => fabricCanvas.remove(l));
      slots.forEach((slot) => {
        slot.set({
          stroke: "transparent",
          strokeDashArray: null,
          strokeWidth: 0,
        });
      });
    }

    fabricCanvas.requestRenderAll();

    // Re-enable history saving
    setTimeout(() => {
      isInternalChangeRef.current = false;
    }, 100);
  }, [activeTab, fabricCanvas]);

  const handleSave = () => {
    if (!fabricCanvas) return;
    fabricCanvas.discardActiveObject();

    const slots = fabricCanvas
      .getObjects()
      .filter((o) => o.name?.startsWith("slot") && !o.name?.includes("label"));
    const stickersAndDrawings = fabricCanvas
      .getObjects()
      .filter(
        (o) =>
          o.name === "sticker" || o.name === "drawing" || o.type === "i-text",
      );

    const slotsData = slots.map((o) => ({
      left: o.left,
      top: o.top,
      width: o.width! * o.scaleX!,
      height: o.height! * o.scaleY!,
      rx: (o as Rect).rx,
      ry: (o as Rect).ry,
      angle: o.angle,
    }));

    // To ensure stickers are visible over camera, they must be ABOVE slots
    // and slots must use destination-out to punch through the background.
    // We temporarily move slots to the bottom (just above background)
    slots.forEach((s) => fabricCanvas.sendObjectToBack(s));

    // We want a transparent overlay for stickers/text, but with holes for slots.
    // However, if the user chose a background color, we want to save that separately
    // so the camera can be seen BEHIND the frame design.

    const savedBgColor = fabricCanvas.backgroundColor;
    fabricCanvas.backgroundColor = "transparent";

    // Make slots transparent holes
    slots.forEach((slotObj: any) => {
      slotObj.set({
        fill: "black",
        globalCompositeOperation: "destination-out",
      });
    });
    fabricCanvas.renderAll();

    // Capture the entire canvas area exactly
    const dataURL = fabricCanvas.toDataURL({
      format: "png",
      quality: 1,
      left: 0,
      top: 0,
      width: fabricCanvas.width,
      height: fabricCanvas.height,
    });

    // Restore slots and background
    fabricCanvas.backgroundColor = savedBgColor;
    slots.forEach((slotObj: any) => {
      slotObj.set({
        fill: "#F0F0F0",
        stroke: "#E0E0E0",
        globalCompositeOperation: "source-over",
      });
    });
    fabricCanvas.renderAll();

    console.log(
      "Saving frame with",
      slotsData.length,
      "slots and color",
      frameColor,
    );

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

  // Determine which tab to show based on selection
  useEffect(() => {
    if (selectedObject) {
      const obj = selectedObject as any;
      if (obj.name?.startsWith("slot")) {
        setActiveTab(null);
      } else if (obj.name === "sticker") {
        if (activeTab !== "stickers") setActiveTab(null);
      } else if (obj.type === "i-text") {
        setActiveTab("text");
      } else if (obj.name === "drawing") {
        if (activeTab !== "draw") setActiveTab(null);
      } else if (obj.type === "image" || obj.type === "fabric-image") {
        if (activeTab !== "stickers") setActiveTab(null);
      }
    }
  }, [selectedObject]);

  // Calculate if landscape is needed for no-frame category
  const isFrameLandscape = frameType.category === "none" && frameType.ratio < 1;
  const needsLandscape = isFrameLandscape && deviceOrientation === "portrait";

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-[#EBE4D8] overflow-hidden relative font-sans",
        deviceOrientation === "landscape" && "flex-row",
      )}
      ref={containerRef}
    >
      {/* Editor View (Always mounted to preserve canvas) */}
      <div
        className={cn(
          "flex-1 flex flex-col relative h-full",
          initialAction === "sticker-upload" &&
            "opacity-0 invisible pointer-events-none",
        )}
      >
        {/* Header */}
        <header
          className={cn(
            "flex items-center justify-between z-40 shrink-0 transition-all",
            deviceOrientation === "landscape"
              ? "absolute top-6 left-6 right-6 pointer-events-none p-0"
              : "h-16 px-4",
          )}
        >
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={onBack}
              className={cn(
                "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform",
                deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10",
              )}
            >
              <X
                size={deviceOrientation === "landscape" ? 24 : 20}
                className="text-gray-900"
                strokeWidth={2.5}
              />
            </button>
            <button
              onClick={undo}
              disabled={history.length <= 1}
              className={cn(
                "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30",
                deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10",
              )}
            >
              <RotateCcw
                size={deviceOrientation === "landscape" ? 22 : 18}
                className="text-gray-900"
                strokeWidth={2.5}
              />
            </button>
            <button
              onClick={redo}
              disabled={redoStack.length === 0}
              className={cn(
                "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30",
                deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10",
              )}
            >
              <RefreshCw
                size={deviceOrientation === "landscape" ? 22 : 18}
                className="text-gray-900"
                strokeWidth={2.5}
              />
            </button>
          </div>

          <button
            onClick={() => setShowRegistration(true)}
            className={cn(
              "bg-[#2B2621] text-white rounded-full font-black shadow-lg active:scale-95 transition-transform pointer-events-auto shrink-0",
              deviceOrientation === "landscape" ? "hidden" : "px-6 py-2 text-sm",
            )}
          >
            저장
          </button>
        </header>

        {/* Main Canvas Area */}
        <div
          className={cn(
            "flex-1 relative flex items-center justify-center overflow-hidden",
            deviceOrientation === "landscape" ? "p-12" : "p-6",
          )}
          style={{
            touchAction: isDrawing ? "none" : "auto",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (isDrawing) {
                setIsDrawing(false);
                if (fabricCanvas) fabricCanvas.isDrawingMode = false;
                setActiveTab(null);
              }
              if (fabricCanvas) {
                fabricCanvas.discardActiveObject();
                fabricCanvas.requestRenderAll();
                setSelectedObject(null);
              }
            }
          }}
        >
          {deviceOrientation === "landscape" && (
            <div className="absolute bottom-10 left-10 z-50">
              <button
                onClick={() => setShowRegistration(true)}
                className="px-12 py-4 bg-[#1A1A1A] text-white rounded-[2rem] font-black text-xl shadow-[0_20px_40px_rgba(0,0,0,0.3)] active:scale-95 transition-transform"
              >
                저장
              </button>
            </div>
          )}
          <div
            className="relative shadow-[0_20px_50px_rgba(0,0,0,0.1)] rounded-sm overflow-hidden"
            style={{
              width: canvasSize.width || "auto",
              height: canvasSize.height || "auto",
              ...(bgImage
                ? {
                    backgroundImage: `url("${bgImage}")`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : { backgroundColor: "white" }),
            }}
          >
            <canvas ref={canvasRef} />

            {/* Slot placeholder markers (matching image 4) */}
            {!frameType.id.startsWith("none") && 
             frameType.category !== "polaroid" &&
             frameType.id !== "classic-1-4" && 
             frameType.id !== "square-4" && 
             frameType.id !== "classic-4-1" && (
              <div className="absolute inset-0 pointer-events-none p-1 flex flex-col justify-end items-center">
                <p className="text-[10px] text-gray-400 font-bold mb-2">
                  Phosom · 2026.04
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 가로 프레임 → 세로 화면일 때 안내 오버레이 제거됨 */}
      </div>

      {/* Bottom Panel */}
      <div
        className={cn(
          "bg-white border-t border-gray-100 flex z-30 transition-all",
          deviceOrientation === "landscape"
            ? "w-[480px] h-full border-l border-t-0 flex-row"
            : "flex-col h-[320px] w-full",
        )}
      >
          {/* Active Tab Panel */}
          <div className="flex-1 relative overflow-hidden h-full">
            <AnimatePresence mode="wait">
              {activeTab ? (
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-5 py-4 h-full overflow-y-auto"
                >
                  {activeTab === "image" && (
                    <div className="space-y-4">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
                        이미지
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => {
                            const input = document.createElement("input");
                            input.type = "file";
                            input.accept = "image/*";
                            input.onchange = (e) => {
                              const file = (e.target as HTMLInputElement)
                                .files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onload = (f) => {
                                  const url = f.target?.result as string;
                                  FabricImage.fromURL(url).then((img) => {
                                    const isNoFrame =
                                      frameType.category === "none" ||
                                      frameType.id.includes("none");
                                    if (fabricCanvas && isNoFrame) {
                                      // Force remove all placeholder slots when adding a custom image in no-frame mode
                                      const slots = fabricCanvas
                                        .getObjects()
                                        .filter(
                                          (o) =>
                                            o.name?.startsWith("slot") ||
                                            (o.type === "rect" &&
                                              !o.get("fill")),
                                        );
                                      fabricCanvas.remove(...slots);
                                      fabricCanvas.requestRenderAll();
                                    }
                                    img.set({
                                      left: canvasSize.width / 2,
                                      top: canvasSize.height / 2,
                                      scaleX: 0.5,
                                      scaleY: 0.5,
                                      originX: "center",
                                      originY: "center",
                                      name: "sticker",
                                    });
                                    fabricCanvas?.add(img);
                                    fabricCanvas?.setActiveObject(img);
                                    fabricCanvas?.renderAll();
                                  });
                                };
                                reader.readAsDataURL(file);
                              }
                            };
                            input.click();
                          }}
                          className="flex flex-col items-center justify-center gap-2 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent group active:scale-[0.98]"
                        >
                          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                            <ImageIcon className="text-gray-600" size={24} />
                          </div>
                          <span className="font-bold text-gray-800 text-sm">
                            갤러리
                          </span>
                        </button>
                        <button
                          onClick={handleSave}
                          className="flex flex-col items-center justify-center gap-2 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent group active:scale-[0.98]"
                        >
                          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Camera className="text-gray-600" size={24} />
                          </div>
                          <span className="font-bold text-gray-800 text-sm">
                            촬영
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === "camera" && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center px-1">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                          레이어 및 영역 구성
                        </p>
                        <span className="text-[10px] font-black text-[#E55737] flex items-center gap-1">
                          <Layers size={12} />
                          영역{" "}
                          {
                            fabricCanvas
                              ?.getObjects()
                              .filter(
                                (o) =>
                                  o.name?.startsWith("slot") &&
                                  !o.name?.includes("label"),
                              ).length
                          }
                          개
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        <button
                          onClick={addSlot}
                          className="h-24 rounded-3xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 group active:scale-[0.98] transition-all"
                        >
                          <Plus
                            size={20}
                            className="text-gray-400 group-hover:scale-110 transition-transform"
                          />
                          <span className="text-[11px] font-black text-gray-500">
                            영역 추가
                          </span>
                        </button>
                      </div>

                      {selectedObject && (
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <button
                            onClick={() => updateOrder("up")}
                            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
                          >
                            <ArrowUp size={14} />
                            앞으로 보내기
                          </button>
                          <button
                            onClick={() => updateOrder("down")}
                            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
                          >
                            <ArrowDown size={14} />
                            뒤로 보내기
                          </button>
                        </div>
                      )}

                      <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
                          도움말
                        </p>
                        <p className="text-[11px] text-gray-500 font-medium leading-relaxed">
                          영역을 자유롭게 배치하고 우측 상단 '저장' 버튼을 눌러
                          <br />
                          나만의 인생네컷 촬영을 시작해보세요!
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === "text" && (
                    <div className="space-y-5">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
                        텍스트 설정
                      </p>

                      {selectedObject && selectedObject.type === "i-text" && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => updateOrder("up")}
                            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
                          >
                            <ArrowUp size={14} />
                            앞으로
                          </button>
                          <button
                            onClick={() => updateOrder("down")}
                            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
                          >
                            <ArrowDown size={14} />
                            뒤로
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between px-2 bg-gray-50 p-4 rounded-2xl">
                        <span className="text-xs font-black text-gray-500">
                          글씨 크기
                        </span>
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() =>
                              setFontSize(Math.max(12, fontSize - 4))
                            }
                            className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold"
                          >
                            -
                          </button>
                          <span className="w-8 text-center font-black text-gray-800">
                            {fontSize}
                          </span>
                          <button
                            onClick={() =>
                              setFontSize(Math.min(200, fontSize + 4))
                            }
                            className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-lg font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <Button
                        onClick={addText}
                        className="w-full h-16 bg-[#2B2621] text-white rounded-3xl font-black text-lg shadow-lg active:scale-[0.98] transition-transform"
                      >
                        텍스트 추가
                      </Button>
                    </div>
                  )}

                  {activeTab === "sticker" && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center px-1">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                          추천 스티커
                        </p>
                        <div className="flex items-center gap-2">
                          {selectedObject &&
                            (selectedObject as any).name === "sticker" && (
                              <div className="flex gap-1 mr-2">
                                <button
                                  onClick={() => updateOrder("up")}
                                  className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  onClick={() => updateOrder("down")}
                                  className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
                                >
                                  <ArrowDown size={12} />
                                </button>
                              </div>
                            )}
                          <button
                            onClick={() => setShowStickerModal(true)}
                            className="text-[10px] font-black text-[#E55737]"
                          >
                            더보기 {">"}
                          </button>
                        </div>
                      </div>
                      <ScrollArea className="w-full">
                        <div className="flex gap-3 pb-2 items-center">
                          <button
                            onClick={() => {
                              setShowBgRemovalModal(true);
                            }}
                            className="w-16 h-16 bg-[#E55737]/10 rounded-2xl p-2 hover:bg-[#E55737]/20 transition-colors flex-shrink-0 border-2 border-dashed border-[#E55737]/30 flex flex-col items-center justify-center gap-1"
                          >
                            <Plus size={20} className="text-[#E55737]" />
                          </button>
                          {STICKERS.slice(0, 10).map((emoji, i) => (
                            <button
                              key={i}
                              onClick={() => addSticker(emoji)}
                              className="w-16 h-16 bg-gray-50 rounded-2xl text-3xl hover:bg-gray-100 flex-shrink-0 flex items-center justify-center shadow-sm"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}

                  {activeTab === "draw" && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setIsDrawing(true);
                            setBrushType("pen");
                            if (fabricCanvas) {
                              fabricCanvas.isDrawingMode = true;
                              fabricCanvas.freeDrawingBrush = new PencilBrush(
                                fabricCanvas,
                              );
                              fabricCanvas.freeDrawingBrush.width = brushWidth;
                              fabricCanvas.freeDrawingBrush.color = brushColor;
                            }
                          }}
                          className={cn(
                            "flex-1 py-3 rounded-xl border-2 font-black transition-all flex items-center justify-center gap-2",
                            brushType === "pen" && isDrawing
                              ? "border-gray-900 bg-gray-900 text-white shadow-md"
                              : "border-gray-100 bg-gray-50 text-gray-400",
                          )}
                        >
                          <Pencil size={18} />펜
                        </button>
                        <button
                          onClick={() => {
                            setIsDrawing(true);
                            setBrushType("eraser");
                          }}
                          className={cn(
                            "flex-1 py-3 rounded-xl border-2 font-black transition-all flex items-center justify-center gap-2",
                            brushType === "eraser" && isDrawing
                              ? "border-gray-900 bg-gray-900 text-white shadow-md"
                              : "border-gray-100 bg-gray-50 text-gray-400",
                          )}
                        >
                          <Eraser size={18} />
                          지우개
                        </button>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
                          브러쉬 색상
                        </p>
                        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                          {[
                            "#000000",
                            "#FFFFFF",
                            "#FF0000",
                            "#0284c7",
                            "#16a34a",
                            "#eab308",
                            "#9333ea",
                            "#db2777",
                            "#f97316",
                          ].map((color) => (
                            <button
                              key={color}
                              onClick={() => setBrushColor(color)}
                              className={cn(
                                "w-8 h-8 rounded-full border-2 transition-all flex-shrink-0 shadow-sm",
                                brushColor === color
                                  ? "border-gray-800 scale-110 shadow-md ring-2 ring-gray-100"
                                  : "border-white",
                              )}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between items-center px-1">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                            두께
                          </p>
                          <span className="text-[10px] font-black text-gray-700">
                            {brushWidth}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="100"
                          value={brushWidth}
                          onChange={(e) =>
                            setBrushWidth(parseInt(e.target.value))
                          }
                          className="w-full h-1.5 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-gray-900"
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === "background" && (
                    <div className="space-y-4">
                      <input
                        ref={bgImageInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (ev) =>
                              setBgImage(ev.target?.result as string);
                            reader.readAsDataURL(file);
                          }
                          e.target.value = "";
                        }}
                      />
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3">
                          배경 이미지
                        </p>
                        {bgImage ? (
                          <div className="flex items-center gap-3">
                            <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100 shadow-sm">
                              <img
                                src={bgImage}
                                className="w-full h-full object-cover"
                                alt="background"
                              />
                            </div>
                            <div className="flex-1 flex gap-2">
                              <button
                                onClick={() => bgImageInputRef.current?.click()}
                                className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
                              >
                                변경
                              </button>
                              <button
                                onClick={() => setBgImage(null)}
                                className="flex-1 py-2 rounded-xl border border-red-100 text-xs font-bold text-red-400"
                              >
                                제거
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => bgImageInputRef.current?.click()}
                            className="w-full py-3 rounded-xl border-2 border-dashed border-gray-200 text-sm font-bold text-gray-400 flex items-center justify-center gap-2"
                          >
                            <ImageIcon size={16} />
                            이미지로 배경 설정
                          </button>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3">
                          배경 색상
                        </p>
                        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                          {FRAME_COLORS.map((item) => (
                            <button
                              key={item.color}
                              onClick={() => setFrameColor(item.color)}
                              className={cn(
                                "w-12 h-12 rounded-full border-4 transition-all flex-shrink-0",
                                frameColor === item.color
                                  ? "border-gray-800 scale-110 shadow-lg"
                                  : "border-white shadow-sm",
                              )}
                              style={{ backgroundColor: item.color }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-300 font-bold p-6 text-center">
                  하단 메뉴를 선택하여
                  <br />
                  프레임을 꾸며보세요.
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Right/Bottom Navigation */}
          <nav
            className={cn(
              "flex items-center safe-area-bottom bg-white",
              deviceOrientation === "landscape"
                ? "flex-col w-24 h-full py-12 border-l border-gray-100 shrink-0 gap-8 justify-start"
                : "pb-12 h-20 w-full border-t border-gray-50 flex-row justify-around px-2 py-4",
            )}
          >
            {[
              { id: "image", label: "이미지", icon: <ImageIcon size={deviceOrientation === "landscape" ? 26 : 22} /> },
              { id: "camera", label: "슬롯", icon: <Square size={deviceOrientation === "landscape" ? 26 : 22} /> },
              { id: "text", label: "텍스트", icon: <Type size={deviceOrientation === "landscape" ? 26 : 22} /> },
              { id: "sticker", label: "스티커", icon: <Sticker size={deviceOrientation === "landscape" ? 26 : 22} /> },
              { id: "draw", label: "그리기", icon: <Pencil size={deviceOrientation === "landscape" ? 26 : 22} /> },
              {
                id: "background",
                label: "배경",
                icon: <Plus className="rotate-45" size={deviceOrientation === "landscape" ? 26 : 22} />,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() =>
                  setActiveTab(activeTab === tab.id ? null : tab.id)
                }
                className={cn(
                  "flex flex-col items-center gap-1.5 transition-all relative",
                  deviceOrientation === "landscape" ? "w-full py-4 text-gray-400" : "px-3 py-1",
                  activeTab === tab.id ? "text-[#E55737]" : "text-gray-400",
                )}
              >
                {activeTab === tab.id && deviceOrientation === "landscape" && (
                  <motion.div
                    layoutId="activeTabIndicator"
                    className="absolute right-0 top-0 bottom-0 w-1 bg-[#E55737] rounded-l-full"
                  />
                )}
                <div
                  className={cn(
                    "transition-transform",
                    activeTab === tab.id ? "scale-110" : "scale-100",
                  )}
                >
                  {tab.icon}
                </div>
                <span className={cn(
                  "font-black",
                  deviceOrientation === "landscape" ? "text-[12px]" : "text-[11px]"
                )}>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

      {/* Registration Overlay */}
      <FrameRegistrationModal
        isOpen={showRegistration}
        onClose={() => setShowRegistration(false)}
        onRegister={handleSave}
        frameName={frameName}
        setFrameName={setFrameName}
        frameDesc={frameDesc}
        setFrameDesc={setFrameDesc}
        keywords={keywords}
        setKeywords={setKeywords}
        visibility={visibility}
        setVisibility={setVisibility}
      />

      {/* Sticker Modal */}
      <StickerBrowserModal
        isOpen={showStickerModal}
        onClose={() => setShowStickerModal(false)}
        myStickers={myStickers}
        onSelectSticker={addSticker}
      />

      {/* Background Removal Modal */}
      <AssetCreationModal
        isOpen={showBgRemovalModal}
        onClose={() => setShowBgRemovalModal(false)}
        initialAction={initialAction}
        onStickerCreated={(url) => setMyStickers((prev) => [url, ...prev])}
        onAddStickerToCanvas={addSticker}
      />

      {/* Frame Type Selector Popup */}
      <FrameTypeSelector
        isOpen={showTypeSelector}
        onSelect={(type) => {
          setFrameType(type);
          setShowTypeSelector(false);
        }}
        onBack={onBack}
      />
    </div>
  );
}
