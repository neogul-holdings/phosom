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
  ChevronLeft,
  Type,
  Image as ImageIcon,
  Sticker,
  Layers,
  Camera,
  Trash2,
  Plus,
  Square,
  Circle,
  ArrowUp,
  ArrowDown,
  Hash,
  X,
  Pencil,
  Eraser,
  ArrowLeft,
  Undo2,
  Redo2,
  Film,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { Badge } from "../ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Input } from "../ui/input";
import { cn } from "@/lib/utils";
import { removeBackground } from "@imgly/background-removal";

const STICKERS = [
  "⭐",
  "❤️",
  "✨",
  "🔥",
  "🎉",
  "🌸",
  "🎀",
  "🎈",
  "🍀",
  "🦋",
  "🧸",
  "☁️",
  "☀️",
  "🌙",
  "🎵",
  "🎨",
  "💖",
  "🍒",
  "🍓",
  "🐾",
  "🐶",
  "🐱",
  "🐰",
  "🐻",
  "🐼",
  "🦄",
  "🌈",
  "💎",
  "👑",
  "💄",
  "💋",
  "💌",
  "🍉",
  "🍩",
  "🍦",
  "🍰",
  "🍭",
  "🍬",
  "🍕",
  "🍟",
  "🍔",
  "🍿",
  "🥤",
  "🍹",
  "🍷",
  "🥂",
  "🍻",
  "☕",
  "⚽",
  "🏀",
  "🏈",
  "⚾",
  "🎾",
  "🏐",
  "🏉",
  "🎱",
  "🏓",
  "🏸",
  "🥅",
  "🏒",
  "🏑",
  "🏏",
  "⛳",
  "🏹",
];

const FRAME_COLORS = [
  { name: "White", color: "#FFFFFF" },
  { name: "Black", color: "#000000" },
  { name: "Pink", color: "#FFD1DC" },
  { name: "Blue", color: "#B2E2F2" },
  { name: "Purple", color: "#E6E6FA" },
  { name: "Yellow", color: "#FFF9C4" },
  { name: "Mint", color: "#B2F2BB" },
];

const FRAME_TYPES = [
  {
    id: "classic-4",
    name: "네컷",
    ratio: 3.2,
    slots: 4,
    icon: <Film size={24} strokeWidth={2.5} />,
    paddingX: 0.06,
    paddingY: 0.06,
    gap: 0.06,
    footer: 0.15,
    category: "classic",
  },
  {
    id: "polaroid-standard",
    name: "폴라로이드",
    ratio: 1.6,
    slots: 1,
    icon: <Camera size={24} strokeWidth={2.5} />,
    paddingX: 0.08,
    paddingY: 0.08,
    gap: 0,
    footer: 0.25,
    category: "polaroid",
    description: "5.4 x 8.6 cm",
  },
  {
    id: "polaroid-square",
    name: "정사각형 폴라로이드",
    ratio: 1.0,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0.1,
    paddingY: 0.1,
    gap: 0,
    footer: 0.2,
    description: "7.6 x 7.6 cm",
    category: "polaroid",
  },
  {
    id: "polaroid-credit",
    name: "신용카드 폴라로이드",
    ratio: 1.62,
    slots: 1,
    icon: <Hash size={24} strokeWidth={2.5} />,
    paddingX: 0.08,
    paddingY: 0.08,
    gap: 0,
    footer: 0.2,
    description: "5.3 x 8.6 cm",
    category: "polaroid",
  },
  {
    id: "none-1-1",
    name: "1:1 정방형",
    ratio: 1.0,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
  {
    id: "none-3-4",
    name: "3:4 세로",
    ratio: 1.333,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
  {
    id: "none-4-3",
    name: "4:3 가로",
    ratio: 0.75,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
  {
    id: "none-9-16",
    name: "9:16 세로",
    ratio: 1.777,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
  {
    id: "none-16-9",
    name: "16:9 가로",
    ratio: 0.5625,
    slots: 1,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
  {
    id: "square-4",
    name: "정방형 (2x2)",
    ratio: 1.5,
    slots: 4,
    icon: <Square size={24} strokeWidth={2.5} />,
    paddingX: 0.05,
    paddingY: 0.05,
    gap: 0.05,
    footer: 0.1,
    category: "classic",
    layout: "grid",
  },
  {
    id: "classic-1-4",
    name: "가로 (1x4)",
    ratio: 0.31,
    slots: 4,
    icon: <Film size={24} strokeWidth={2.5} />,
    paddingX: 0.06,
    paddingY: 0.06,
    gap: 0.06,
    footer: 0,
    category: "classic",
    layout: "horizontal",
  },
  {
    id: "classic-4-1",
    name: "세로 (4x1)",
    ratio: 3.2,
    slots: 4,
    icon: <Film size={24} strokeWidth={2.5} />,
    paddingX: 0.06,
    paddingY: 0.06,
    gap: 0.06,
    footer: 0,
    category: "classic",
    layout: "vertical",
  },
];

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
  const [selectorStep, setSelectorStep] = useState<
    "main" | "multishot" | "polaroid" | "none"
  >("main");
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
      setBgRemovalState("upload");
      setOriginalImage(null);
      setProcessedImage(null);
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
  const handleBgRemovalClose = useCallback(() => {
    setShowBgRemovalModal(false);
    setBgRemovalStep("result");
    setStickerName("");
    setStickerDesc("");
    setStickerKeywords([]);
    setStickerVisibility("public");
    if (initialAction === "sticker-upload") {
      onBack();
    }
  }, [initialAction, onBack]);

  const [bgRemovalState, setBgRemovalState] = useState<
    "upload" | "processing" | "result"
  >("upload");
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [myStickers, setMyStickers] = useState<string[]>([]);
  const [bgCompareMode, setBgCompareMode] = useState<"before" | "after">(
    "after",
  );
  const [bgRemovalStep, setBgRemovalStep] = useState<"result" | "info">(
    "result",
  );
  const [stickerName, setStickerName] = useState("");
  const [stickerDesc, setStickerDesc] = useState("");
  const [stickerKeywords, setStickerKeywords] = useState<string[]>([]);
  const [stickerVisibility, setStickerVisibility] = useState("public");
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Show original immediately
    const reader = new FileReader();
    reader.onload = (event) => {
      setOriginalImage(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    setBgRemovalState("processing");

    try {
      // 1. Sanitize input: Convert to PNG using a canvas to handle complex formats like AVIF
      const imageUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imageUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not get canvas context");
      ctx.drawImage(img, 0, 0);

      const sanitizedBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Canvas toBlob failed"));
        }, "image/png");
      });
      URL.revokeObjectURL(imageUrl);

      // 2. Perform background removal with explicit PNG output
      const blob = await removeBackground(sanitizedBlob, {
        output: {
          format: "image/png",
          quality: 0.8,
        },
      });

      const url = URL.createObjectURL(blob);
      setProcessedImage(url);
      setBgRemovalState("result");
      setBgCompareMode("after");
    } catch (error) {
      console.error("Background removal failed:", error);
      // Fallback: use original image if removal fails
      const readerFallback = new FileReader();
      readerFallback.onload = (event) => {
        setProcessedImage(event.target?.result as string);
        setBgRemovalState("result");
        setBgCompareMode("after");
      };
      readerFallback.readAsDataURL(file);
    }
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
                              setBgRemovalState("upload");
                              setOriginalImage(null);
                              setProcessedImage(null);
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
      <AnimatePresence>
        {showRegistration && (
          <motion.div
            key="registration"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="absolute inset-0 z-[100] flex flex-col bg-white text-raccoon-dark"
          >
            <header className="h-16 px-6 flex items-center gap-4 flex-shrink-0 bg-white/50 backdrop-blur-sm z-20">
              <button
                onClick={() => setShowRegistration(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
              >
                <ChevronLeft size={24} />
              </button>
              <h2 className="text-xl font-display text-raccoon-dark">
                프레임 등록
              </h2>
            </header>

            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              <div className="space-y-3">
                <label className="text-sm font-bold text-gray-400 ml-1">
                  프레임 이름
                </label>
                <Input
                  placeholder="예: 벚꽃 흩날리는 오후"
                  value={frameName}
                  onChange={(e) => setFrameName(e.target.value)}
                  className="bg-white border-gray-100 h-16 rounded-2xl text-raccoon-dark placeholder:text-gray-300 focus-visible:ring-cotton-pink shadow-sm"
                />
              </div>

              <div className="space-y-3">
                <label className="text-sm font-bold text-gray-400 ml-1">
                  상세 설명
                </label>
                <textarea
                  placeholder="프레임에 대한 설명을 적어주세요."
                  value={frameDesc}
                  onChange={(e) => setFrameDesc(e.target.value)}
                  className="w-full bg-white border border-gray-100 rounded-2xl p-4 h-40 text-raccoon-dark placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-cotton-pink resize-none shadow-sm"
                />
              </div>

              <div className="space-y-4">
                <label className="text-sm font-bold text-gray-400 ml-1">
                  무드 태그
                </label>
                <div className="flex flex-wrap gap-2">
                  {["러블리", "시크", "봄", "네컷", "감성", "빈티지"].map(
                    (tag) => (
                      <Badge
                        key={tag}
                        className={cn(
                          "px-4 py-2 rounded-full border-none cursor-pointer transition-all shadow-sm",
                          keywords.includes(tag)
                            ? "bg-cotton-pink text-white"
                            : "bg-white text-gray-400 hover:bg-gray-50",
                        )}
                        onClick={() => {
                          if (keywords.includes(tag))
                            setKeywords(keywords.filter((k) => k !== tag));
                          else setKeywords([...keywords, tag]);
                        }}
                      >
                        #{tag}
                      </Badge>
                    ),
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <label className="text-sm font-bold text-gray-400 ml-1">
                  공개 범위
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "public", label: "전체 공개" },
                    { id: "link", label: "링크 공개" },
                    { id: "private", label: "비공개" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setVisibility(opt.id)}
                      className={cn(
                        "py-4 rounded-2xl text-sm font-bold transition-all border-2 shadow-sm",
                        visibility === opt.id
                          ? "bg-cotton-pink/10 border-cotton-pink text-cotton-pink"
                          : "bg-white border-transparent text-gray-400 hover:border-gray-100",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 pb-8 safe-area-bottom bg-white border-t border-gray-100 flex-shrink-0 z-30">
              <button
                onClick={handleSave}
                className="w-full bg-cotton-pink text-white rounded-3xl py-8 text-xl font-black shadow-[0_10px_30px_rgba(255,209,220,0.3)] transition-all"
              >
                최종 등록하기
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticker Modal */}
      <AnimatePresence>
        {showStickerModal && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute inset-0 z-[110] flex flex-col bg-white"
          >
            <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-20">
              <h2 className="text-lg font-bold text-raccoon-dark">
                스티커 탐색
              </h2>
              <button
                onClick={() => setShowStickerModal(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
              >
                <X size={24} />
              </button>
            </header>
            <ScrollArea className="flex-1 p-6">
              <div className="space-y-8 pb-32">
                {myStickers.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-gray-400 ml-1">
                      내 스티커
                    </h3>
                    <div className="grid grid-cols-4 gap-4">
                      {myStickers.map((src, i) => (
                        <button
                          key={`my-${i}`}
                          onClick={() => {
                            addSticker(src);
                            setShowStickerModal(false);
                          }}
                          className="aspect-square bg-white rounded-2xl overflow-hidden transition-colors border border-gray-50 flex items-center justify-center shadow-sm p-1"
                        >
                          <img
                            src={src}
                            alt=""
                            className="max-w-full max-h-full object-contain"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    기본 스티커
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {STICKERS.map((emoji, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          addSticker(emoji);
                          setShowStickerModal(false);
                        }}
                        className="aspect-square bg-white rounded-2xl text-4xl transition-colors border border-gray-50 flex items-center justify-center shadow-sm"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Removal Modal */}
      <AnimatePresence>
        {showBgRemovalModal && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute inset-0 z-[120] flex flex-col bg-white"
          >
            <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-20">
              <div className="flex items-center gap-3">
                {bgRemovalStep === "info" && (
                  <button
                    onClick={() => setBgRemovalStep("result")}
                    className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
                  >
                    <ArrowLeft size={24} />
                  </button>
                )}
                <h2 className="text-lg font-bold text-raccoon-dark">
                  {bgRemovalStep === "info" ? "스티커 정보 입력" : "나만의 스티커 만들기"}
                </h2>
              </div>
              <button
                onClick={handleBgRemovalClose}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
              >
                <X size={24} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center">
              {bgRemovalState === "upload" && (
                <div className="w-full flex flex-col items-center justify-center flex-1">
                  <div className="w-full max-w-sm aspect-square border-2 border-dashed border-cotton-pink/50 rounded-3xl bg-white flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="w-16 h-16 bg-cotton-pink/10 rounded-full flex items-center justify-center mb-4">
                      <ImageIcon size={32} className="text-cotton-pink" />
                    </div>
                    <h3 className="text-lg font-bold text-raccoon-dark mb-2">
                      이미지 업로드
                    </h3>
                    <p className="text-sm text-gray-400">
                      앨범에서 사진을 선택하면
                      <br />
                      자동으로 배경이 제거됩니다.
                    </p>
                  </div>
                </div>
              )}

              {bgRemovalState === "processing" && (
                <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                  <div className="relative w-24 h-24">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{
                        repeat: Infinity,
                        duration: 2,
                        ease: "linear",
                      }}
                      className="absolute inset-0 border-4 border-gray-100 border-t-cotton-pink rounded-full"
                    />
                    <div className="absolute inset-0 flex items-center justify-center text-2xl">
                      ✨
                    </div>
                  </div>
                  <p className="text-lg font-bold text-raccoon-dark animate-pulse">
                    배경을 지우는 중...
                  </p>
                </div>
              )}

              {bgRemovalState === "result" &&
                originalImage &&
                processedImage && (
                  <div className="w-full max-w-sm flex flex-col items-center pb-10">
                    {bgRemovalStep === "result" ? (
                      <div className="w-full flex flex-col items-center space-y-8 animate-in fade-in duration-300">
                        <div className="w-full aspect-square rounded-3xl overflow-hidden bg-gray-100 relative shadow-inner flex-shrink-0">
                          <div
                            className="absolute inset-0 opacity-20"
                            style={{
                              backgroundImage:
                                "linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)",
                              backgroundSize: "20px 20px",
                              backgroundPosition:
                                "0 0, 0 10px, 10px -10px, -10px 0px",
                            }}
                          />

                          <AnimatePresence mode="wait">
                            <motion.img
                              key={bgCompareMode}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              src={
                                bgCompareMode === "before"
                                  ? originalImage
                                  : processedImage
                              }
                              alt="result"
                              className="absolute inset-0 w-full h-full object-contain p-4 transition-all"
                            />
                          </AnimatePresence>

                          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm rounded-full p-1 flex shadow-lg z-20">
                            <button
                              onClick={() => setBgCompareMode("before")}
                              className={cn(
                                "px-4 py-1.5 rounded-full text-xs font-bold transition-colors",
                                bgCompareMode === "before"
                                  ? "bg-raccoon-dark text-white"
                                  : "text-gray-500 hover:text-raccoon-dark",
                              )}
                            >
                              원본
                            </button>
                            <button
                              onClick={() => setBgCompareMode("after")}
                              className={cn(
                                "px-4 py-1.5 rounded-full text-xs font-bold transition-colors",
                                bgCompareMode === "after"
                                  ? "bg-cotton-pink text-white"
                                  : "text-gray-500 hover:text-cotton-pink",
                              )}
                            >
                              누끼 제거
                            </button>
                          </div>
                        </div>

                        <div className="w-full flex gap-3 pt-4">
                          {initialAction === "sticker-upload" ? (
                            <>
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setBgRemovalState("upload");
                                  setOriginalImage(null);
                                  setProcessedImage(null);
                                }}
                                className="flex-1 rounded-xl py-6 font-bold border-2 border-gray-200 text-gray-600 hover:bg-gray-50"
                              >
                                다시 하기
                              </Button>
                              <Button
                                onClick={() => setBgRemovalStep("info")}
                                className="flex-1 rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl transition-transform active:scale-95"
                              >
                                등록하기
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setMyStickers((prev) => [
                                    processedImage,
                                    ...prev,
                                  ]);
                                  addSticker(processedImage);
                                  handleBgRemovalClose();
                                }}
                                className="flex-1 rounded-xl py-6 font-bold border-2 border-cotton-pink text-cotton-pink hover:bg-cotton-pink/5"
                              >
                                바로 사용하기
                              </Button>
                              <Button
                                onClick={() => setBgRemovalStep("info")}
                                className="flex-1 rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl transition-transform active:scale-95"
                              >
                                등록하기
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-3">
                          <label className="text-sm font-bold text-gray-400 ml-1">
                            스티커 이름
                          </label>
                          <Input
                            placeholder="예: 귀여운 너구리"
                            value={stickerName}
                            onChange={(e) => setStickerName(e.target.value)}
                            className="bg-white border-gray-100 h-14 rounded-2xl text-raccoon-dark placeholder:text-gray-300 focus-visible:ring-cotton-pink shadow-sm"
                          />
                        </div>

                        <div className="space-y-3">
                          <label className="text-sm font-bold text-gray-400 ml-1">
                            상세 설명
                          </label>
                          <textarea
                            placeholder="스티커에 대한 설명을 적어주세요."
                            value={stickerDesc}
                            onChange={(e) => setStickerDesc(e.target.value)}
                            className="w-full bg-white border border-gray-100 rounded-2xl p-4 h-32 text-raccoon-dark placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-cotton-pink resize-none shadow-sm"
                          />
                        </div>

                        <div className="space-y-4">
                          <label className="text-sm font-bold text-gray-400 ml-1">
                            무드 태그
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {[
                              "러블리",
                              "시크",
                              "봄",
                              "네컷",
                              "감성",
                              "빈티지",
                            ].map((tag) => (
                              <Badge
                                key={tag}
                                className={cn(
                                  "px-4 py-2 rounded-full border-none cursor-pointer transition-all shadow-sm",
                                  stickerKeywords.includes(tag)
                                    ? "bg-cotton-pink text-white"
                                    : "bg-white text-gray-400 hover:bg-gray-50",
                                )}
                                onClick={() => {
                                  if (stickerKeywords.includes(tag))
                                    setStickerKeywords(
                                      stickerKeywords.filter((k) => k !== tag),
                                    );
                                  else
                                    setStickerKeywords([
                                      ...stickerKeywords,
                                      tag,
                                    ]);
                                }}
                              >
                                #{tag}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-sm font-bold text-gray-400 ml-1">
                            공개 범위
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: "public", label: "전체 공개" },
                              { id: "link", label: "링크 공개" },
                              { id: "private", label: "비공개" },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => setStickerVisibility(opt.id)}
                                className={cn(
                                  "py-4 rounded-2xl text-sm font-bold transition-all border-2 shadow-sm",
                                  stickerVisibility === opt.id
                                    ? "bg-cotton-pink/10 border-cotton-pink text-cotton-pink"
                                    : "bg-white border-transparent text-gray-400 hover:border-gray-100",
                                )}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex gap-3 pt-4">
                          <Button
                            variant="ghost"
                            onClick={() => setBgRemovalStep("result")}
                            className="flex-1 rounded-xl py-6 font-bold text-gray-400"
                          >
                            취소
                          </Button>
                          <Button
                            onClick={() => {
                              setMyStickers((prev) => [
                                processedImage,
                                ...prev,
                              ]);
                              // If it wasn't a direct upload from explore, add it to canvas too
                              if (initialAction !== "sticker-upload") {
                                addSticker(processedImage);
                              }
                              handleBgRemovalClose();
                            }}
                            className="flex-2 rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl transition-transform active:scale-95"
                          >
                            등록 완료
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Frame Type Selector Popup */}
      <AnimatePresence>
        {showTypeSelector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[2rem] p-8 w-full max-w-sm shadow-2xl space-y-6 flex flex-col"
            >
              <div className="text-center space-y-2 flex-shrink-0">
                <h3 className="text-2xl font-black text-[#1A1A1A]">
                  {selectorStep === "main" && "스타일 선택"}
                  {selectorStep === "multishot" && "네컷 스타일"}
                  {selectorStep === "polaroid" && "폴라로이드 스타일"}
                  {selectorStep === "none" && "비율 선택"}
                </h3>
                <p className="text-sm text-gray-400 font-medium">
                  {selectorStep === "main" && "어떤 스타일로 제작할까요?"}
                  {selectorStep === "multishot" &&
                    "원하는 레이아웃을 골라보세요."}
                  {selectorStep === "polaroid" && "원하는 사이즈를 골라보세요."}
                  {selectorStep === "none" && "원하는 비율을 선택하세요."}
                </p>
              </div>

              <div className="space-y-4">
                {selectorStep === "main" && (
                  <div className="grid gap-3">
                    <button
                      onClick={() => setSelectorStep("multishot")}
                      className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                        🎞️
                      </div>
                      <div>
                        <h4 className="font-black text-gray-900 text-lg">
                          네컷
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          Multi-shot Layout
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => setSelectorStep("polaroid")}
                      className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                        📸
                      </div>
                      <div>
                        <h4 className="font-black text-gray-900 text-lg">
                          폴라로이드
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          Polaroid Style
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => setSelectorStep("none")}
                      className="flex items-center gap-6 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent text-left group"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl">
                        ⏹️
                      </div>
                      <div>
                        <h4 className="font-black text-gray-900 text-lg">
                          프레임 없음
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                          Custom Ratio
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {selectorStep === "multishot" && (
                  <div className="grid gap-3">
                    <button
                      onClick={() => {
                        setFrameType(
                          FRAME_TYPES.find((f) => f.id === "square-4")!,
                        );
                        setShowTypeSelector(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        ⏹️
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">
                          정방형 (2x2)
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          4 Shots Grid
                        </p>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setFrameType(
                          FRAME_TYPES.find((f) => f.id === "classic-1-4")!,
                        );
                        setShowTypeSelector(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        🎞️
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">가로 (1x4)</h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          4 Shots Strip
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setFrameType(
                          FRAME_TYPES.find((f) => f.id === "classic-4-1")!,
                        );
                        setShowTypeSelector(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        🎞️
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">세로 (4x1)</h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          4 Shots Vertical Strip
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {selectorStep === "polaroid" && (
                  <div className="grid gap-3">
                    <button
                      onClick={() => {
                        setFrameType(
                          FRAME_TYPES.find(
                            (f) => f.id === "polaroid-standard",
                          )!,
                        );
                        setShowTypeSelector(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        📱
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">
                          직사각형 폴라로이드
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          5.4 X 8.6cm
                        </p>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setFrameType(
                          FRAME_TYPES.find((f) => f.id === "polaroid-square")!,
                        );
                        setShowTypeSelector(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        ⏹️
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">
                          정사각형 폴라로이드
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          7.6 x 7.6 cm
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {selectorStep === "none" && (
                  <div className="grid grid-cols-2 gap-3">
                    {FRAME_TYPES.filter((type) => type.category === "none").map(
                      (type) => (
                        <button
                          key={type.id}
                          onClick={() => {
                            setFrameType(type);
                            setShowTypeSelector(false);
                          }}
                          className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all active:scale-95 text-center group"
                        >
                          <div className="text-3xl group-hover:scale-110 transition-transform">
                            {type.icon}
                          </div>
                          <span className="font-black text-gray-900 text-sm whitespace-nowrap">
                            {type.name}
                          </span>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2">
                {selectorStep !== "main" ? (
                  <Button
                    variant="ghost"
                    onClick={() => setSelectorStep("main")}
                    className="w-full text-gray-400 font-bold rounded-full"
                  >
                    이전으로
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    onClick={onBack}
                    className="w-full text-gray-400 font-bold rounded-full"
                  >
                    뒤로가기
                  </Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
