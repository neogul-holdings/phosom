import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
  RefObject,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Camera,
  RefreshCw,
  Image as ImageIcon,
  Check,
  X,
  Sticker,
  Type,
  Layers,
  ExternalLink,
  Globe,
  User,
  Layout,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

// MediaPipe Selfie Segmentation
import { SelfieSegmentation } from "@mediapipe/selfie_segmentation";

const FRAME_TYPES = [
  {
    id: "classic-4",
    name: "네컷",
    ratio: 3.2,
    slots: 4,
    icon: "🎞️",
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
    icon: "📸",
    paddingX: 0.08,
    paddingY: 0.08,
    gap: 0,
    footer: 0.25,
    description: "5.4 x 8.6 cm",
    category: "polaroid",
  },
  {
    id: "polaroid-square",
    name: "정사각형 폴라로이드",
    ratio: 1.0,
    slots: 1,
    icon: "⏹️",
    paddingX: 0.15,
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
    icon: "💳",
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
    icon: "🟦",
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
    icon: "📱",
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
    icon: "📺",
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
    icon: "🤳",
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
    icon: "🖥️",
    paddingX: 0,
    paddingY: 0,
    gap: 0,
    footer: 0,
    category: "none",
  },
];

const SCENES = [
  { id: "none", name: "없음", url: "", description: "단색 배경" },
  {
    id: "tech-dinner",
    name: "회장님 사단과 회식",
    url: "https://images.unsplash.com/photo-1543007630-9710e4a00a20?auto=format&fit=crop&q=80&w=1280&h=720",
    description: "옆자리에 앉아있는 느낌",
  },
  {
    id: "office-meeting",
    name: "전략 회의 합류",
    url: "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&q=80&w=1280&h=720",
    description: "회의에 참여한 느낌",
  },
  {
    id: "busan-market",
    name: "시장 어묵 먹방",
    url: "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&q=80&w=1280&h=720",
    description: "시장 바이브",
  },
  {
    id: "bokeh",
    name: "보케 배경 (기본)",
    url: "https://images.unsplash.com/photo-1475139441338-693e7dbe20b6?auto=format&fit=crop&q=80&w=1280&h=720",
    description: "은은한 보케 배경",
  },
];

const NukkiPreview = ({
  virtualCanvasRef,
  slot,
  frameType,
  isFull,
}: {
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot?: any;
  frameType?: any;
  isFull?: boolean;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animationFrame: number;
    const render = () => {
      if (canvasRef.current && virtualCanvasRef.current) {
        const targetCanvas = canvasRef.current;
        const sourceCanvas = virtualCanvasRef.current;
        const targetCtx = targetCanvas.getContext("2d", { alpha: true });

        if (targetCtx) {
          if (isFull) {
            if (targetCanvas.width !== sourceCanvas.width) {
              targetCanvas.width = sourceCanvas.width;
              targetCanvas.height = sourceCanvas.height;
            }
            targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
            targetCtx.drawImage(sourceCanvas, 0, 0);
          } else if (slot && frameType) {
            const targetCanvas = canvasRef.current;
            const sourceCanvas = virtualCanvasRef.current;
            const targetCtx = targetCanvas.getContext("2d");
            if (!targetCtx) return;

            // Calculate slot aspect ratio
            let slotRatio = 1;
            if (frameType.canvasSize) {
              slotRatio = slot.width / slot.height;
            } else {
              // ratio is height/width (e.g. 3.2 for strip)
              // width is (1-2*px), height is (1-py-footer-(slots-1)*gap)/slots
              // But we are passed absolute normalized units in 'slot' sometimes
              if (slot.width && slot.height) {
                // slot.width and slot.height are relative to frame width and height respectively
                // absWidth = slot.width * FrameW
                // absHeight = slot.height * FrameH
                // FrameH = FrameW * frameType.ratio
                // Ratio = absWidth / absHeight = slot.width / (slot.height * frameType.ratio)
                slotRatio = slot.width / (slot.height * (frameType.ratio || 1));
              }
            }

            if (targetCanvas.width !== 500) {
              targetCanvas.width = 500;
              targetCanvas.height = Math.round(500 / slotRatio);
            }

            targetCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

            // Perform "cover" crop from source (camera feed)
            const sourceRatio = sourceCanvas.width / sourceCanvas.height;
            let sx, sy, sw, sh;

            if (sourceRatio > slotRatio) {
              sh = sourceCanvas.height;
              sw = sourceCanvas.height * slotRatio;
              sx = (sourceCanvas.width - sw) / 2;
              sy = 0;
            } else {
              sw = sourceCanvas.width;
              sh = sourceCanvas.width / slotRatio;
              sx = 0;
              sy = (sourceCanvas.height - sh) / 2;
            }

            targetCtx.drawImage(
              sourceCanvas,
              sx,
              sy,
              sw,
              sh,
              0,
              0,
              targetCanvas.width,
              targetCanvas.height,
            );
          }
        }
      }
      animationFrame = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animationFrame);
  }, [virtualCanvasRef, slot, frameType, isFull]);

  return (
    <div className="w-full h-full relative">
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover"
        style={{
          filter: isFull ? "brightness(1.1) contrast(1.05)" : "none",
          imageRendering: "auto",
        }}
      />
    </div>
  );
};

const SlotVideo = ({
  stream,
  isMirror,
  isNukkiMode,
  virtualCanvasRef,
  slot,
  frameType,
}: {
  stream: MediaStream | null;
  isMirror: boolean;
  isNukkiMode: boolean;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement>;
  slot: any;
  frameType: any;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream && !isNukkiMode) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch((e) => {
        if (e.name !== "AbortError") console.error("Slot video play error:", e);
      });
    }
  }, [stream, isNukkiMode]);

  if (isNukkiMode) {
    return (
      <NukkiPreview
        virtualCanvasRef={virtualCanvasRef}
        slot={slot}
        frameType={frameType}
      />
    );
  }

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-cover relative pointer-events-none"
      style={{
        transform: isMirror ? "scaleX(-1)" : "none",
      }}
    />
  );
};

export default function CameraView({
  onBack,
  onComplete,
  frameData,
}: {
  onBack: () => void;
  onComplete?: (shots: string[]) => void;
  frameData: {
    url: string;
    type: any;
    backgroundColor?: string;
    backgroundImage?: string;
  } | null;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [selectedFrameType, setSelectedFrameType] = useState<any>(null);
  const [isSelectingFrame, setIsSelectingFrame] = useState(false);
  const [selectorStep, setSelectorStep] = useState<
    "main" | "polaroid" | "none"
  >("main");
  const [selectedOrientation, setSelectedOrientation] = useState<
    "portrait" | "landscape"
  >("portrait");
  const [frameOverlay, setFrameOverlay] = useState<string | null>(null);
  const [shots, setShots] = useState<string[]>([]);
  const [pendingShot, setPendingShot] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [showFlash, setShowFlash] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">(
    "user",
  );
  const [showResult, setShowResult] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [deviceOrientation, setDeviceOrientation] = useState<
    "portrait" | "landscape"
  >("portrait");

  useEffect(() => {
    const update = () => {
      setDeviceOrientation(
        window.innerWidth > window.innerHeight ? "landscape" : "portrait",
      );
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // Live Segmentation State
  const [isNukkiMode, setIsNukkiMode] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (!showResult) {
      setIsSaved(false);
    }
  }, [showResult]);

  const [selectedScene, setSelectedScene] = useState<any>(null);
  const [segmentationReady, setSegmentationReady] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const sourceVideoRef = useRef<HTMLVideoElement>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement>(null);
  const segmentationRef = useRef<SelfieSegmentation | null>(null);
  const requestRef = useRef<number | null>(null);
  const shotsRef = useRef<string[]>([]);
  const activeSlotRef = useRef<any>(null);
  const sceneImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const shotsImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const personCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs for stale closures in onResults
  const selectedSceneRef = useRef<any>(null);
  const cameraFacingRef = useRef<"user" | "environment">("user");
  const selectedFrameTypeRef = useRef<any>(null);
  const isCapturingRef = useRef(false);
  const isModelLoadingRef = useRef(false);
  const segmentationReadyRef = useRef(false);
  const activeSlotRatioRef = useRef<number>(1.4);

  // Person Transformation in scene
  const [personTransform, setPersonTransform] = useState({
    x: 0,
    y: 0,
    scale: 1,
  });
  const personTransformRef = useRef({ x: 0, y: 0, scale: 1 });

  const customBgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const src = frameData?.backgroundImage ?? null;
    if (src) {
      const img = new Image();
      if (!src.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.src = src;
      customBgRef.current = img;
    } else {
      customBgRef.current = null;
    }
  }, [frameData?.backgroundImage]);

  useEffect(() => {
    personTransformRef.current = personTransform;
  }, [personTransform]);

  useEffect(() => {
    selectedFrameTypeRef.current = selectedFrameType;
  }, [selectedFrameType]);

  useEffect(() => {
    isCapturingRef.current = isCapturing;
  }, [isCapturing]);

  useEffect(() => {
    isModelLoadingRef.current = isModelLoading;
  }, [isModelLoading]);

  useEffect(() => {
    segmentationReadyRef.current = segmentationReady;
  }, [segmentationReady]);

  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    selectedSceneRef.current = selectedScene;
  }, [selectedScene]);

  const activeSlot = useMemo(() => {
    if (!selectedFrameType) return null;

    const hasSlotData =
      selectedFrameType.slotData && selectedFrameType.slotData.length > 0;
    const totalSlots = hasSlotData
      ? selectedFrameType.slotData.length
      : Math.max(1, selectedFrameType.slots);

    const index = shots.length;

    if (index >= totalSlots) return null;

    if (hasSlotData) {
      return selectedFrameType.slotData[index];
    }

    // Generic slot calculation for preset frames
    const slots = Math.max(1, selectedFrameType.slots);
    const px = selectedFrameType.paddingX ?? 0;
    const py = selectedFrameType.paddingY ?? 0;
    const gap = selectedFrameType.gap ?? 0;
    const footer = selectedFrameType.footer ?? 0;

    const slotHeight = (1 - py - footer - (slots - 1) * gap) / slots;
    const slotWidth = 1 - 2 * px;

    return {
      left: 0.5,
      top: py + index * (slotHeight + gap) + slotHeight / 2,
      width: slotWidth,
      height: slotHeight,
      isDefault: true,
    };
  }, [selectedFrameType, shots.length]);

  useEffect(() => {
    if (activeSlot && selectedFrameType) {
      // Calculate true aspect ratio of the slot by combining relative slot size and frame ratio
      activeSlotRatioRef.current =
        (activeSlot.height / activeSlot.width) *
        (selectedFrameType.ratio || 1.4);
    } else if (selectedFrameType) {
      activeSlotRatioRef.current = selectedFrameType.ratio || 1.4;
    }
  }, [activeSlot, selectedFrameType]);

  const frameTransform = useMemo(() => {
    return { x: 0, y: 0, scale: 1 };
  }, []);

  const isFrameLandscape = useMemo(() => {
    if (!selectedFrameType) return false;
    if (selectedFrameType.canvasSize) {
      return (
        selectedFrameType.canvasSize.width > selectedFrameType.canvasSize.height
      );
    }
    return (selectedFrameType.ratio || 1) < 1;
  }, [selectedFrameType]);

  const needsLandscape = isFrameLandscape && deviceOrientation === "portrait";
  const isLandscapeUI = isFrameLandscape && deviceOrientation === "landscape";

  useEffect(() => {
    if (selectedFrameType) {
      console.log("Selected Frame Type:", selectedFrameType);
      console.log("Active Slot:", activeSlot);
    }
  }, [selectedFrameType, activeSlot]);

  useEffect(() => {
    if (frameData) {
      setFrameOverlay(frameData.url);

      const customType = { ...frameData.type };
      if (customType.slotData) {
        // Use the slots from the editor directly
        customType.slots = customType.slotData.length;
      } else {
        // Fallback for standard frames
        customType.slots = customType.slots || 1;
      }

      console.log(
        "Selected Frame Type:",
        customType.name,
        "Slots:",
        customType.slots ||
          (customType.slotData ? customType.slotData.length : 0),
      );
      setSelectedFrameType(customType);
    } else {
      setIsSelectingFrame(true);
    }
  }, [frameData]);

  useEffect(() => {
    let isMounted = true;

    const start = async () => {
      try {
        setCameraError(null);

        // Always stop existing stream before starting a new one
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        // Add a small delay to ensure the hardware is released
        await new Promise((resolve) => setTimeout(resolve, 300));

        if (!isMounted) return;

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCameraError(
            "이 브라우저는 카메라를 지원하지 않습니다. 최신 브라우저를 사용해주세요.",
          );
          return;
        }

        const constraints = {
          video: {
            facingMode: cameraFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        };

        let activeStream: MediaStream;
        try {
          activeStream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (e) {
          console.warn(
            "Failed with ideal constraints, trying simple video: true",
            e,
          );
          activeStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (!isMounted) {
          activeStream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = activeStream;
        setStream(activeStream);

        // Connect to source video for segmentation
        if (sourceVideoRef.current) {
          sourceVideoRef.current.srcObject = activeStream;
          sourceVideoRef.current.play().catch((e) => {
            if (e.name !== "AbortError")
              console.warn("Source video play error:", e);
          });
        }

        console.log("Stream successfully obtained:", activeStream.id);
      } catch (err: any) {
        if (!isMounted) return;
        console.error("Error accessing camera:", err);
        if (
          err.name === "NotAllowedError" ||
          err.name === "PermissionDeniedError"
        ) {
          setCameraError(
            "카메라 권한이 거부되었습니다. 브라우저 주소창 옆의 '자물쇠' 또는 '카메라' 아이콘을 클릭하여 권한을 허용해주세요. 만약 해결되지 않는다면 [새 탭에서 열기]를 통해 앱을 실행해주세요.",
          );
        } else if (
          err.name === "NotFoundError" ||
          err.name === "DevicesNotFoundError"
        ) {
          setCameraError(
            "카메라를 찾을 수 없습니다. 카메라가 연결되어 있는지 확인해주세요.",
          );
        } else if (
          err.name === "NotReadableError" ||
          err.name === "TrackStartError"
        ) {
          setCameraError(
            "카메라가 다른 앱에서 사용 중이거나 브라우저 보안 정책에 의해 차단되었습니다. 다른 카메라 앱을 종료하고 페이지를 새로고침 해주세요.",
          );
        } else {
          setCameraError(
            "카메라를 시작하는 중 오류가 발생했습니다: " + err.message,
          );
        }
      }
    };

    start();

    return () => {
      isMounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [cameraFacing, retryCount]);

  const startCamera = () => {
    setRetryCount((prev) => prev + 1);
  };

  // Remove availableScenes as we only want custom frame in Nukki mode
  useEffect(() => {
    if (frameOverlay) {
      const img = new Image();
      if (!frameOverlay.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.src = frameOverlay;
      sceneImagesRef.current["custom-frame"] = img;
    }
  }, [frameOverlay]);

  useEffect(() => {
    if (frameOverlay && isNukkiMode) {
      if (!selectedScene || selectedScene.id !== "custom-frame") {
        setSelectedScene({
          id: "custom-frame",
          name: "내가 만든 프레임",
          url: frameOverlay,
        });
      }
    } else if (isNukkiMode && !frameOverlay) {
      // Default fallback if no custom frame - strictly use bokeh if none picked
      if (!selectedScene) {
        setSelectedScene(SCENES.find((s) => s.id === "bokeh") || SCENES[0]);
      }
    }
  }, [frameOverlay, isNukkiMode, selectedScene]);

  useEffect(() => {
    // Preload preset scenes
    SCENES.forEach((scene) => {
      if (!scene.url) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = () => {
        delete sceneImagesRef.current[scene.id];
      };
      img.src = scene.url;
      sceneImagesRef.current[scene.id] = img;
    });

    return () => {
      // Clean up
      if (segmentationRef.current) {
        segmentationRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    selectedSceneRef.current = selectedScene;
  }, [selectedScene]);

  useEffect(() => {
    cameraFacingRef.current = cameraFacing;
  }, [cameraFacing]);

  const isNukkiModeRef = useRef(false);
  useEffect(() => {
    isNukkiModeRef.current = isNukkiMode;
  }, [isNukkiMode]);

  const drawFrame = useCallback(
    (results?: any) => {
      if (
        !virtualCanvasRef.current ||
        !sourceVideoRef.current ||
        !selectedFrameType
      )
        return;
      const canvas = virtualCanvasRef.current;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      const video = sourceVideoRef.current;
      if (video.videoWidth === 0 || video.videoHeight === 0) return;

      const totalRatio = selectedFrameType.canvasSize
        ? selectedFrameType.canvasSize.height /
          selectedFrameType.canvasSize.width
        : selectedFrameType.ratio || 1.4;

      const targetW = 1080;
      const targetH = Math.round(targetW * totalRatio);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw custom background image (takes priority over preset scenes)
      if (
        customBgRef.current &&
        customBgRef.current.complete &&
        customBgRef.current.naturalWidth > 0
      ) {
        const bgImg = customBgRef.current;
        const bgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
        const canvasRatio = canvas.width / canvas.height;
        let dw, dh, dx, dy;
        if (bgRatio > canvasRatio) {
          dh = canvas.height;
          dw = canvas.height * bgRatio;
          dx = (canvas.width - dw) / 2;
          dy = 0;
        } else {
          dw = canvas.width;
          dh = canvas.width / bgRatio;
          dx = 0;
          dy = (canvas.height - dh) / 2;
        }
        ctx.drawImage(bgImg, dx, dy, dw, dh);
      }

      // Draw background scene (only when no custom bg is set)
      const currentScene = selectedSceneRef.current;
      if (
        !customBgRef.current &&
        currentScene &&
        currentScene.id !== "none" &&
        currentScene.id !== "custom-frame"
      ) {
        const bgImg = sceneImagesRef.current[currentScene.id];
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          const bgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
          const canvasRatio = canvas.width / canvas.height;
          let dw, dh, dx, dy;
          if (bgRatio > canvasRatio) {
            dh = canvas.height;
            dw = canvas.height * bgRatio;
            dx = (canvas.width - dw) / 2;
            dy = 0;
          } else {
            dw = canvas.width;
            dh = canvas.width / bgRatio;
            dx = 0;
            dy = (canvas.height - dh) / 2;
          }
          ctx.drawImage(bgImg, dx, dy, dw, dh);
        }
      }

      // Draw previous shots
      shotsRef.current.forEach((shot, idx) => {
        const totalSlots = selectedFrameType.slotData
          ? selectedFrameType.slotData.length
          : selectedFrameType.slots;
        if (idx >= totalSlots) return;

        let s = selectedFrameType.slotData
          ? selectedFrameType.slotData[idx]
          : null;
        if (!s) {
          const slots = selectedFrameType.slots;
          const px = selectedFrameType.paddingX ?? 0.06;
          const py = selectedFrameType.paddingY ?? 0.06;
          const footer = selectedFrameType.footer ?? 0.15;
          const gap = selectedFrameType.gap ?? 0.06;
          const sH = (1 - py - footer - (slots - 1) * gap) / slots;
          const sW = 1 - 2 * px;
          s = {
            left: 0.5,
            top: py + idx * (sH + gap) + sH / 2,
            width: sW,
            height: sH,
            isDefault: true,
          };
        }

        const sX =
          (s.isDefault
            ? s.left - s.width / 2
            : (s.left - s.width / 2) /
              (selectedFrameType.canvasSize?.width || 1)) * canvas.width;
        const sY =
          (s.isDefault
            ? s.top - s.height / 2
            : (s.top - s.height / 2) /
              (selectedFrameType.canvasSize?.height || 1)) * canvas.height;
        const sW =
          (s.isDefault
            ? s.width
            : s.width / (selectedFrameType.canvasSize?.width || 1)) *
          canvas.width;
        const sH =
          (s.isDefault
            ? s.height
            : s.height / (selectedFrameType.canvasSize?.height || 1)) *
          canvas.height;

        let img = shotsImagesRef.current[shot];
        if (!img) {
          img = new Image();
          img.src = shot;
          shotsImagesRef.current[shot] = img;
        }
        if (img.complete) ctx.drawImage(img, sX, sY, sW, sH);
      });

      // Draw Active Slot
      const slot = activeSlotRef.current;
      if (slot) {
        const slotX =
          (slot.isDefault
            ? slot.left - slot.width / 2
            : (slot.left - slot.width / 2) /
              (selectedFrameType.canvasSize?.width || 1)) * canvas.width;
        const slotY =
          (slot.isDefault
            ? slot.top - slot.height / 2
            : (slot.top - slot.height / 2) /
              (selectedFrameType.canvasSize?.height || 1)) * canvas.height;
        const slotW =
          (slot.isDefault
            ? slot.width
            : slot.width / (selectedFrameType.canvasSize?.width || 1)) *
          canvas.width;
        const slotH =
          (slot.isDefault
            ? slot.height
            : slot.height / (selectedFrameType.canvasSize?.height || 1)) *
          canvas.height;

        if (!personCanvasRef.current) {
          personCanvasRef.current = document.createElement("canvas");
        }
        const personCanvas = personCanvasRef.current;
        if (
          personCanvas.width !== Math.round(slotW) ||
          personCanvas.height !== Math.round(slotH)
        ) {
          personCanvas.width = Math.round(slotW);
          personCanvas.height = Math.round(slotH);
        }
        const pCtx = personCanvas.getContext("2d", {
          willReadFrequently: true,
        })!;
        pCtx.save();
        pCtx.clearRect(0, 0, personCanvas.width, personCanvas.height);

        const cameraRatio = video.videoWidth / video.videoHeight;
        const slotRatio = personCanvas.width / personCanvas.height;
        let vsw, vsh, vsx, vsy;

        if (cameraRatio > slotRatio) {
          vsh = video.videoHeight;
          vsw = vsh * slotRatio;
          vsx = (video.videoWidth - vsw) / 2;
          vsy = 0;
        } else {
          vsw = video.videoWidth;
          vsh = vsw / slotRatio;
          vsx = 0;
          vsy = (video.videoHeight - vsh) / 2;
        }

        if (cameraFacingRef.current === "user") {
          pCtx.translate(personCanvas.width, 0);
          pCtx.scale(-1, 1);
        }

        const drawSrc = results && results.image ? results.image : video;
        pCtx.drawImage(
          drawSrc,
          vsx,
          vsy,
          vsw,
          vsh,
          0,
          0,
          personCanvas.width,
          personCanvas.height,
        );

        if (results && results.segmentationMask && isNukkiModeRef.current) {
          pCtx.globalCompositeOperation = "destination-in";
          pCtx.drawImage(
            results.segmentationMask,
            vsx,
            vsy,
            vsw,
            vsh,
            0,
            0,
            personCanvas.width,
            personCanvas.height,
          );
        }
        pCtx.restore();
        ctx.drawImage(personCanvas, slotX, slotY, slotW, slotH);
      }

      // Draw frame overlay on top of everything
      if (frameOverlay) {
        const overlayImg = sceneImagesRef.current["custom-frame"];
        if (overlayImg && overlayImg.complete && overlayImg.naturalWidth > 0) {
          ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);
        }
      }

      ctx.restore();
      if (isModelLoadingRef.current) setIsModelLoading(false);
      if (!segmentationReadyRef.current) {
        segmentationReadyRef.current = true;
        setSegmentationReady(true);
      }
    },
    [selectedFrameType, frameData, frameOverlay],
  );

  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);

  useEffect(() => {
    activeSlotRef.current = activeSlot;
  }, [activeSlot]);

  useEffect(() => {
    if (isNukkiMode && !segmentationRef.current) {
      setIsModelLoading(true);
      const segmentation = new SelfieSegmentation({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      });
      segmentation.setOptions({ modelSelection: 0, selfieMode: false });
      segmentation.onResults((results) => {
        drawFrame(results);
      });
      segmentationRef.current = segmentation;
    }
  }, [isNukkiMode, drawFrame]);

  const processVideo = useCallback(async () => {
    if (
      isNukkiModeRef.current &&
      segmentationRef.current &&
      sourceVideoRef.current &&
      sourceVideoRef.current.readyState === 4
    ) {
      await segmentationRef.current.send({ image: sourceVideoRef.current });
    } else if (
      sourceVideoRef.current &&
      sourceVideoRef.current.readyState === 4
    ) {
      drawFrame();
    }
    requestRef.current = requestAnimationFrame(processVideo);
  }, [drawFrame]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(processVideo);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [processVideo]);

  const capturePhoto = () => {
    const hasBg = !!frameData?.backgroundImage;
    const nukkiCanvasReady =
      isNukkiMode && (segmentationReady || segmentationReadyRef.current);
    // 배경 이미지가 있거나 누끼 모드일 때 virtual canvas 사용 (배경 합성 포함)
    const useVirtualCanvas =
      (nukkiCanvasReady || hasBg) &&
      virtualCanvasRef.current &&
      virtualCanvasRef.current.width > 0;

    const source = useVirtualCanvas
      ? virtualCanvasRef.current
      : sourceVideoRef.current;

    if (!source) {
      console.warn("Capture failed: all sources null.");
      return;
    }

    handleCaptureProcess(source);
  };

  const handleCaptureProcess = (
    source: HTMLVideoElement | HTMLCanvasElement,
  ) => {
    if (pendingShot || !selectedFrameType) return;

    let vw = 1280;
    let vh = 720;

    if (source instanceof HTMLVideoElement) {
      vw = source.videoWidth;
      vh = source.videoHeight;
    } else if (source instanceof HTMLCanvasElement) {
      vw = source.width;
      vh = source.height;
    }

    if (vw === 0 || vh === 0) {
      console.warn("Capture aborted: zero dimensions.");
      return;
    }

    // Trigger shutter flash
    setShowFlash(true);
    setTimeout(() => setShowFlash(false), 150);

    setIsCapturing(true);

    const canvas = document.createElement("canvas");
    const index = shots.length;

    // Calculate target dimensions based on current slot
    const currentActiveSlot = activeSlot;
    let slotX = 0,
      slotY = 0,
      slotW = vw,
      slotH = vh;
    let targetRatio = vw / vh;

    if (currentActiveSlot) {
      const totalW = selectedFrameType.canvasSize?.width || 1080;
      const totalH =
        selectedFrameType.canvasSize?.height ||
        Math.round(1080 * (selectedFrameType.ratio || 1.4));

      const isDefault = !!currentActiveSlot.isDefault;

      slotW = isDefault
        ? currentActiveSlot.width * totalW
        : currentActiveSlot.width;
      slotH = isDefault
        ? currentActiveSlot.height * totalH
        : currentActiveSlot.height;
      slotX = isDefault
        ? (currentActiveSlot.left - currentActiveSlot.width / 2) * totalW
        : currentActiveSlot.left - currentActiveSlot.width / 2;
      slotY = isDefault
        ? (currentActiveSlot.top - currentActiveSlot.height / 2) * totalH
        : currentActiveSlot.top - currentActiveSlot.height / 2;

      targetRatio = slotW / slotH;
    }

    canvas.width = 1080;
    canvas.height = Math.round(canvas.width / targetRatio);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 0. Fill background
    ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (source instanceof HTMLCanvasElement) {
      // 커스텀 슬롯(isDefault=false)은 에디터 좌표계 → 버추얼 캔버스 좌표계로 스케일 변환
      let srcX = slotX,
        srcY = slotY,
        srcW = slotW,
        srcH = slotH;
      if (
        currentActiveSlot &&
        !currentActiveSlot.isDefault &&
        selectedFrameType?.canvasSize
      ) {
        const sx2 = source.width / selectedFrameType.canvasSize.width;
        const sy2 = source.height / selectedFrameType.canvasSize.height;
        srcX = slotX * sx2;
        srcY = slotY * sy2;
        srcW = slotW * sx2;
        srcH = slotH * sy2;
      }
      ctx.drawImage(
        source,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    } else {
      // Standard video capture with center crop
      const inputRatio = vw / vh;
      let sw, sh, sx, sy;

      if (inputRatio > targetRatio) {
        sh = vh;
        sw = vh * targetRatio;
        sx = (vw - sw) / 2;
        sy = 0;
      } else {
        sw = vw;
        sh = vw / targetRatio;
        sx = 0;
        sy = (vh - sh) / 2;
      }

      if (cameraFacing === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    }

    try {
      const data = canvas.toDataURL("image/jpeg", 0.9);
      setPendingShot(data);
    } catch (err) {
      console.error("Failed to capture image:", err);
    }

    setTimeout(() => setIsCapturing(false), 300);
  };

  const confirmShot = () => {
    if (pendingShot && selectedFrameType) {
      const newShots = [...shots, pendingShot];
      setShots(newShots);
      setPendingShot(null);

      const targetSlots = Math.max(1, selectedFrameType.slots);
      if (newShots.length >= targetSlots) {
        setTimeout(() => setShowResult(true), 500);
      }
    }
  };

  const retakeShot = () => {
    setPendingShot(null);
  };

  // Use a ref for the countdown timer to avoid multiple intervals and state staleness issues
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleCaptureClick = () => {
    if (!selectedFrameType) {
      setIsSelectingFrame(true);
      return;
    }

    if (countdown !== null || pendingShot) return;

    // Start countdown
    let count = 3;
    setCountdown(count);

    // Clear any existing timer
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      count -= 1;
      if (count >= 0) {
        setCountdown(count > 0 ? count : null);
        if (count === 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          capturePhoto();
        }
      }
    }, 1000);
  };

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const toggleCamera = () => {
    setCameraFacing((prev) => (prev === "user" ? "environment" : "user"));
  };

  useEffect(() => {
    if (
      showResult &&
      resultCanvasRef.current &&
      shots.length > 0 &&
      selectedFrameType
    ) {
      const canvas = resultCanvasRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const drawResult = async () => {
        // Base dimensions from the canvas size provided in metadata if available
        const actualRatio = selectedFrameType.canvasSize
          ? selectedFrameType.canvasSize.height /
            selectedFrameType.canvasSize.width
          : selectedFrameType.ratio || 1.4;

        let outputWidth = 1200;
        let outputHeight = Math.round(outputWidth * actualRatio);

        console.log("Result Canvas Sizing:", {
          id: selectedFrameType.id,
          actualRatio,
          outputWidth,
          outputHeight,
        });

        canvas.width = outputWidth;
        canvas.height = outputHeight;

        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        ctx.clearRect(0, 0, outputWidth, outputHeight);

        // Draw background first
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        const isCustom = !!selectedFrameType.slotData;
        const totalSlots = isCustom
          ? selectedFrameType.slotData.length
          : Math.max(1, selectedFrameType.slots);

        // 1. Draw shots bottom to top
        ctx.fillStyle = frameData?.backgroundColor || "#FFFFFF";
        ctx.fillRect(0, 0, outputWidth, outputHeight);

        // Draw custom background image in result
        const bgImageSrc = frameData?.backgroundImage ?? null;
        if (bgImageSrc) {
          const bgImg =
            customBgRef.current?.complete &&
            customBgRef.current.naturalWidth > 0
              ? customBgRef.current
              : await new Promise<HTMLImageElement>((resolve) => {
                  const img = new Image();
                  if (bgImageSrc && !bgImageSrc.startsWith("data:")) {
                    img.crossOrigin = "anonymous";
                  }
                  img.onload = () => resolve(img);
                  img.src = bgImageSrc;
                });
          if (bgImg.naturalWidth > 0) {
            const bgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
            const canvasRatio = outputWidth / outputHeight;
            let dw, dh, dx, dy;
            if (bgRatio > canvasRatio) {
              dh = outputHeight;
              dw = outputHeight * bgRatio;
              dx = (outputWidth - dw) / 2;
              dy = 0;
            } else {
              dw = outputWidth;
              dh = outputWidth / bgRatio;
              dx = 0;
              dy = (outputHeight - dh) / 2;
            }
            ctx.drawImage(bgImg, dx, dy, dw, dh);
          }
        }

        for (let i = 0; i < totalSlots; i++) {
          // In standard presets, i=0 is top slot.
          // In custom editor frames, i=0 is bottom-most layer.
          // However, 'shots' are populated in order of capture.
          // For custom, shots[0] was taken in slotData[0] (which is the bottom-most layer).
          // For standard, shots[0] was taken in top slot.

          const shotIndex = i;
          const shotDataURL = shots[shotIndex];

          if (!shotDataURL) continue;

          const img = new Image();
          img.src = shotDataURL;
          await new Promise((resolve) => (img.onload = resolve));

          if (
            isCustom &&
            selectedFrameType.slotData?.[i] &&
            selectedFrameType.canvasSize
          ) {
            const slot = selectedFrameType.slotData[i];
            const scaleX = outputWidth / selectedFrameType.canvasSize.width;
            const scaleY = outputHeight / selectedFrameType.canvasSize.height;

            ctx.save();
            ctx.translate(slot.left * scaleX, slot.top * scaleY);
            ctx.rotate(((slot.angle || 0) * Math.PI) / 180);

            const w = slot.width * scaleX;
            const h = slot.height * scaleY;
            const x = -w / 2;
            const y = -h / 2;

            // Draw clipping path
            ctx.beginPath();
            if (slot.rx > 0) {
              const r = Math.min(slot.rx * scaleX, w / 2, h / 2);
              if (ctx.roundRect) {
                ctx.roundRect(x, y, w, h, r);
              } else {
                ctx.moveTo(x + r, y);
                ctx.arcTo(x + w, y, x + w, y + h, r);
                ctx.arcTo(x + w, y + h, x, y + h, r);
                ctx.arcTo(x, y + h, x, y, r);
                ctx.arcTo(x, y, x + w, y, r);
                ctx.closePath();
              }
            } else {
              ctx.rect(x, y, w, h);
            }
            ctx.clip();

            // Draw image with cover crop
            const imgRatio = img.width / img.height;
            const slotRatio = w / h;
            let sx, sy, sw, sh;
            if (imgRatio > slotRatio) {
              sh = img.height;
              sw = img.height * slotRatio;
              sx = (img.width - sw) / 2;
              sy = 0;
            } else {
              sw = img.width;
              sh = img.width / slotRatio;
              sx = 0;
              sy = (img.height - sh) / 2;
            }

            ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
            ctx.restore();
          } else if (!isCustom) {
            // Generic preset drawing based on frame properties
            const slots = Math.max(1, selectedFrameType.slots);
            const px = selectedFrameType.paddingX ?? 0.06;
            const py = selectedFrameType.paddingY ?? 0.06;
            const gap = selectedFrameType.gap ?? 0.06;
            const footer = selectedFrameType.footer ?? 0.15;

            const slotWidth = outputWidth * (1 - 2 * px);
            const slotHeight =
              (outputHeight * (1 - py - footer - (slots - 1) * gap)) / slots;

            const imgRatio = img.width / img.height;
            const slotRatio = slotWidth / slotHeight;
            let sx, sy, sw, sh;
            if (imgRatio > slotRatio) {
              sh = img.height;
              sw = img.height * slotRatio;
              sx = (img.width - sw) / 2;
              sy = 0;
            } else {
              sw = img.width;
              sh = img.width / slotRatio;
              sx = 0;
              sy = (img.height - sh) / 2;
            }

            ctx.drawImage(
              img,
              sx,
              sy,
              sw,
              sh,
              outputWidth * px,
              outputHeight * (py + i * (slotHeight / outputHeight + gap)),
              slotWidth,
              slotHeight,
            );
          }
        }

        // 2. Draw Frame Overlay on top
        if (frameOverlay) {
          const frameImg = new Image();
          if (frameOverlay && !frameOverlay.startsWith("data:")) {
            frameImg.crossOrigin = "anonymous";
          }
          frameImg.src = frameOverlay;
          await new Promise((resolve) => (frameImg.onload = resolve));
          ctx.drawImage(frameImg, 0, 0, outputWidth, outputHeight);
        } else if (!isCustom && !selectedFrameType.id.startsWith("none")) {
          // Draw a simple default frame if no overlay but frame type is selected (and not "None")
          ctx.strokeStyle = "#E5E5E5";
          ctx.lineWidth = 2;

          const slots = Math.max(1, selectedFrameType.slots);
          const px = selectedFrameType.paddingX ?? 0.06;
          const py = selectedFrameType.paddingY ?? 0.06;
          const gap = selectedFrameType.gap ?? 0.06;
          const footer = selectedFrameType.footer ?? 0.15;

          const slotWidth = outputWidth * (1 - 2 * px);
          const slotHeight =
            (outputHeight * (1 - py - footer - (slots - 1) * gap)) / slots;

          for (let i = 0; i < selectedFrameType.slots; i++) {
            ctx.strokeRect(
              outputWidth * px,
              outputHeight * (py + i * (slotHeight / outputHeight + gap)),
              slotWidth,
              slotHeight,
            );
          }
        }
      };

      drawResult();
    }
  }, [
    showResult,
    shots,
    frameOverlay,
    selectedFrameType,
    frameData?.backgroundImage,
  ]);

  return (
    <div
      className={cn(
        "flex flex-col bg-black relative overflow-hidden",
        isLandscapeUI ? "fixed inset-0 z-[9999]" : "h-full",
      )}
    >
      {/* Off-screen processors */}
      <canvas
        ref={virtualCanvasRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "640px",
          height: "480px",
          opacity: 0,
          pointerEvents: "none",
          zIndex: -110,
        }}
      />
      <video
        ref={sourceVideoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "640px",
          height: "480px",
          opacity: 0,
          pointerEvents: "none",
          zIndex: -100,
        }}
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).play().catch(console.error);
        }}
      />
      <AnimatePresence>
        {showFlash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-white z-[100] pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Top Bar Controls */}
      <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-50 pointer-events-none">
        <div className="flex gap-2 pointer-events-auto items-center">
          <button
            onClick={onBack}
            className="p-3 bg-black/20 backdrop-blur-md rounded-2xl text-white border border-white/10 transition-all active:scale-90 shadow-lg"
          >
            <ChevronLeft size={24} />
          </button>

          <button
            onClick={() => setIsNukkiMode(!isNukkiMode)}
            className={cn(
              "p-3 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 border shadow-lg",
              isNukkiMode
                ? "bg-cotton-pink text-white border-cotton-pink shadow-[0_0_15px_rgba(232,96,60,0.5)]"
                : "bg-black/20 backdrop-blur-md text-white border-white/10",
            )}
          >
            <UserPlus size={20} />
            <span className="text-sm font-bold truncate">라이브 누끼</span>
          </button>
        </div>

        <button
          onClick={toggleCamera}
          className="p-3 bg-black/20 backdrop-blur-md rounded-2xl text-white border border-white/10 transition-all pointer-events-auto active:scale-90 shadow-lg"
        >
          <RefreshCw size={24} />
        </button>
      </div>

      <AnimatePresence>
        {isNukkiMode && !frameOverlay && (
          <div className="absolute top-24 left-0 right-0 z-50 pointer-events-none flex flex-col gap-4 px-6">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-black/40 backdrop-blur-xl rounded-2xl p-3 border border-white/10 flex gap-3 overflow-x-auto scrollbar-hide pointer-events-auto shadow-2xl"
            >
              {SCENES.map((scene) => (
                <button
                  key={scene.id}
                  onClick={() => setSelectedScene(scene)}
                  className={cn(
                    "flex-shrink-0 w-24 h-16 rounded-xl border-2 transition-all relative overflow-hidden group bg-white/5",
                    selectedScene?.id === scene.id
                      ? "border-cotton-pink scale-105"
                      : "border-white/20 opacity-60 hover:opacity-100",
                  )}
                >
                  {scene.url ? (
                    <img
                      src={scene.url}
                      className="w-full h-full object-cover"
                      alt={scene.name}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-800 text-white text-xs">
                      {scene.name}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-1 text-center">
                    <span className="text-[10px] text-white font-bold leading-tight">
                      {scene.name}
                    </span>
                  </div>
                </button>
              ))}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* 가로 프레임 → 세로 화면일 때 안내 오버레이 */}
      <AnimatePresence>
        {needsLandscape && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[150] bg-black/90 flex flex-col items-center justify-center gap-6"
          >
            <motion.div
              animate={{ rotate: [0, 0, 90, 90, 0] }}
              transition={{
                repeat: Infinity,
                duration: 2.5,
                ease: "easeInOut",
                times: [0, 0.3, 0.5, 0.8, 1],
              }}
              className="text-7xl select-none"
            >
              📱
            </motion.div>
            <div className="flex flex-col items-center gap-2">
              <p className="text-white text-xl font-black">
                핸드폰을 가로로 들어주세요
              </p>
              <p className="text-white/40 text-sm font-medium">
                가로 프레임은 가로 모드에서 촬영해요
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute inset-0 z-0 bg-raccoon-dark flex items-center justify-center overflow-hidden">
        {!stream && !cameraError && (
          <div className="flex flex-col items-center gap-4 animate-pulse">
            <div className="w-16 h-16 rounded-full border-4 border-t-cotton-pink border-white/20 animate-spin" />
            <p className="text-white/60 font-bold">카메라를 불러오는 중...</p>
          </div>
        )}

        {stream && !selectedFrameType && (
          <div
            className={cn(
              "absolute inset-0 z-0 bg-raccoon-dark flex items-center justify-center overflow-hidden",
            )}
          >
            {isNukkiMode ? (
              <div className="w-full h-full">
                <NukkiPreview
                  virtualCanvasRef={virtualCanvasRef}
                  isFull={true}
                />
              </div>
            ) : (
              <video
                ref={(el) => {
                  if (el && stream) {
                    if (el.srcObject !== stream) el.srcObject = stream;
                    el.play().catch((e) => {
                      if (e.name !== "AbortError")
                        console.error("Background video play error:", e);
                    });
                  }
                }}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                style={{
                  transform: cameraFacing === "user" ? "scaleX(-1)" : "none",
                  filter: "brightness(1.1) contrast(1.05)",
                }}
              />
            )}
          </div>
        )}
        {false && stream && isNukkiMode && (
          <div className="w-full h-full">
            <NukkiPreview
              virtualCanvasRef={virtualCanvasRef}
              slot={activeSlot}
              frameType={selectedFrameType}
            />
          </div>
        )}
        {isModelLoading && (
          <div className="flex flex-col items-center gap-4 animate-pulse z-[60] bg-black/60 p-8 rounded-[2.5rem] backdrop-blur-md pointer-events-none border border-white/10">
            <div className="w-12 h-12 rounded-full border-4 border-t-[#E55737] border-white/10 animate-spin" />
            <p className="text-white font-black text-lg">
              AI가 배경을 지우는 중...
            </p>
            <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">
              잠시만 기다려주세요
            </p>
          </div>
        )}
        {cameraError && (
          <div className="p-8 text-center space-y-4 max-w-xs z-50">
            <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Camera className="text-white/40" size={40} />
            </div>
            <p className="text-white font-medium">{cameraError}</p>
            <div className="flex flex-col gap-2">
              <Button
                onClick={() => startCamera()}
                className="cotton-gradient text-raccoon-dark font-bold rounded-xl"
              >
                다시 시도
              </Button>
              <Button
                onClick={() => window.open(window.location.href, "_blank")}
                variant="outline"
                className="bg-transparent border-white/20 text-white font-bold rounded-xl flex items-center justify-center gap-2"
              >
                <ExternalLink size={16} />새 탭에서 열기
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Capture Guide Mask - Rendered full-screen as an overlay */}
      <AnimatePresence>
        {selectedFrameType && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center overflow-hidden"
          >
            <div
              ref={frameContainerRef}
              className={cn(
                "relative shadow-2xl overflow-hidden max-w-full max-h-full",
              )}
              style={{
                aspectRatio: selectedFrameType.canvasSize
                  ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`
                  : selectedFrameType.ratio
                    ? `1 / ${selectedFrameType.ratio}`
                    : "1 / 1.4",
                width: isFrameLandscape ? "100%" : "auto",
                height: isFrameLandscape ? "auto" : "100%",
                backgroundColor: frameData?.backgroundColor || "#FFFFFF",
              }}
            >
              {/* Custom Background Image Layer */}
              {frameData?.backgroundImage && (
                <img
                  src={frameData.backgroundImage}
                  alt="background"
                  className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
                />
              )}

              {/* Slots Container */}
              <div className="absolute inset-0 z-10">
                {selectedFrameType.slotData &&
                selectedFrameType.slotData.length > 0 ? (
                  selectedFrameType.slotData.map((slot: any, i: number) => {
                    const totalSlots = selectedFrameType.slotData.length;
                    const currentSlotIndex = shots.length;
                    const shotIndexForSlot = i;

                    const left =
                      (slot.left / selectedFrameType.canvasSize.width) * 100;
                    const top =
                      (slot.top / selectedFrameType.canvasSize.height) * 100;
                    const width =
                      (slot.width / selectedFrameType.canvasSize.width) * 100;
                    const height =
                      (slot.height / selectedFrameType.canvasSize.height) * 100;

                    return (
                      <motion.div
                        key={i}
                        initial={false}
                        animate={{
                          x: "-50%",
                          y: "-50%",
                          rotate: slot.angle || 0,
                          scale: 1,
                          borderColor:
                            currentSlotIndex === i ? "#E8603C" : "transparent",
                          backgroundColor: "#000000", // Black background for slot if no video
                          opacity: 1,
                        }}
                        className={cn(
                          "absolute border-2 transition-all duration-300 flex items-center justify-center overflow-hidden",
                        )}
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${width}%`,
                          height: `${height}%`,
                          borderRadius:
                            slot.rx > 0
                              ? slot.rx > slot.width / 3
                                ? "9999px"
                                : "12px"
                              : "0",
                          zIndex: i,
                          boxSizing: "border-box",
                        }}
                      >
                        {shots[shotIndexForSlot] ? (
                          <img
                            src={shots[shotIndexForSlot]}
                            alt="shot"
                            className="w-full h-full object-cover relative z-0"
                          />
                        ) : currentSlotIndex === i &&
                          !cameraError &&
                          !!stream ? (
                          <div
                            key={`video-container-${i}`}
                            className="absolute inset-0 z-10 bg-transparent overflow-hidden"
                          >
                            <SlotVideo
                              stream={stream}
                              isMirror={cameraFacing === "user"}
                              isNukkiMode={isNukkiMode}
                              virtualCanvasRef={virtualCanvasRef}
                              slot={slot}
                              frameType={selectedFrameType}
                            />
                            <div className="absolute inset-0 border-4 border-cotton-pink animate-pulse pointer-events-none z-20 shadow-[inset_0_0_20px_rgba(232,96,60,0.3)]" />
                          </div>
                        ) : null}
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="absolute inset-0 z-10">
                    {Array.from({
                      length: Math.max(1, selectedFrameType.slots),
                    }).map((_, i) => {
                      const totalSlots = Math.max(1, selectedFrameType.slots);
                      const currentSlotIndex = shots.length;
                      const shotIndexForSlot = i;

                      const px = selectedFrameType.paddingX ?? 0.06;
                      const py = selectedFrameType.paddingY ?? 0.06;
                      const gap = selectedFrameType.gap ?? 0.06;
                      const footer = selectedFrameType.footer ?? 0.15;
                      const slotHeight =
                        (1 - py - footer - (totalSlots - 1) * gap) / totalSlots;

                      const left = 50;
                      const top =
                        (py + i * (slotHeight + gap) + slotHeight / 2) * 100;
                      const width = (1 - 2 * px) * 100;
                      const height = slotHeight * 100;

                      return (
                        <motion.div
                          key={i}
                          initial={false}
                          animate={{
                            x: "-50%",
                            y: "-50%",
                            scale: 1,
                            borderColor:
                              currentSlotIndex === i
                                ? "#E8603C"
                                : "rgba(255,255,255,0.2)",
                            backgroundColor: "#000000",
                          }}
                          className={cn(
                            "absolute border-2 transition-all duration-500 flex items-center justify-center overflow-hidden",
                          )}
                          style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                            borderRadius:
                              selectedFrameType.category === "polaroid" ||
                              selectedFrameType.category === "none"
                                ? "0"
                                : "8px",
                            zIndex: currentSlotIndex === i ? 50 : i,
                          }}
                        >
                          {shots[shotIndexForSlot] ? (
                            <img
                              src={shots[shotIndexForSlot]}
                              alt="shot"
                              className="w-full h-full object-cover relative z-0 opacity-100"
                            />
                          ) : currentSlotIndex === i &&
                            !cameraError &&
                            !!stream ? (
                            <div
                              key={`video-container-default-${i}`}
                              className="absolute inset-0 z-10 bg-transparent overflow-hidden"
                            >
                              <SlotVideo
                                stream={stream}
                                isMirror={cameraFacing === "user"}
                                isNukkiMode={isNukkiMode}
                                virtualCanvasRef={virtualCanvasRef}
                                slot={{
                                  left: 0.5,
                                  top:
                                    py +
                                    i * (slotHeight + gap) +
                                    slotHeight / 2,
                                  width: 1 - 2 * px,
                                  height: slotHeight,
                                  isDefault: true,
                                }}
                                frameType={selectedFrameType}
                              />
                              <div className="absolute inset-0 border-4 border-cotton-pink animate-pulse pointer-events-none z-20 shadow-[inset_0_0_20px_rgba(232,96,60,0.3)]" />
                            </div>
                          ) : null}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Frame Overlay (Frame + Stickers) on top of everything */}
              {frameOverlay && (
                <img
                  src={frameOverlay}
                  alt="frame"
                  className="absolute inset-0 w-full h-full object-fill z-20 pointer-events-none"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Flash Effect */}
      <AnimatePresence>
        {isCapturing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-white z-[60]"
          />
        )}
      </AnimatePresence>

      {/* Shot Review Overlay */}
      <AnimatePresence>
        {pendingShot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/90 z-[80] flex flex-col items-center justify-center p-6 backdrop-blur-md"
          >
            <div className="flex-1 w-full flex items-center justify-center py-10">
              <div
                className="relative shadow-2xl overflow-hidden max-w-full max-h-[65vh] rounded-lg"
                style={{
                  aspectRatio: `1 / ${selectedFrameType.ratio || 1}`,
                  width: isFrameLandscape ? "100%" : "auto",
                  height: isFrameLandscape ? "auto" : "100%",
                  backgroundColor: frameData?.backgroundColor || "#FFFFFF",
                  ...(frameData?.backgroundImage
                    ? {
                        backgroundImage: `url("${frameData.backgroundImage}")`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }
                    : {}),
                }}
              >
                {/* Show current shot in its correct slot */}
                <div className="absolute inset-0 z-10 overflow-hidden rounded-lg">
                  {selectedFrameType.slotData ? (
                    selectedFrameType.slotData.map((slot: any, i: number) => {
                      const totalSlots = selectedFrameType.slotData.length;
                      const currentSlotIndex = shots.length;
                      const shotIndexForSlot = i;

                      const left =
                        (slot.left / selectedFrameType.canvasSize.width) * 100;
                      const top =
                        (slot.top / selectedFrameType.canvasSize.height) * 100;
                      const width =
                        (slot.width / selectedFrameType.canvasSize.width) * 100;
                      const height =
                        (slot.height / selectedFrameType.canvasSize.height) *
                        100;

                      return (
                        <div
                          key={i}
                          className="absolute overflow-hidden"
                          style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                            transform: `translate(-50%, -50%) rotate(${slot.angle || 0}deg)`,
                            borderRadius:
                              slot.rx > 4 || slot.rx > slot.width / 4
                                ? "9999px"
                                : "4px",
                          }}
                        >
                          {shots[shotIndexForSlot] && (
                            <img
                              src={shots[shotIndexForSlot]}
                              className="w-full h-full object-cover"
                            />
                          )}
                          {currentSlotIndex === i && pendingShot && (
                            <img
                              src={pendingShot}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="absolute inset-0">
                      {Array.from({
                        length: Math.max(1, selectedFrameType.slots),
                      }).map((_, i) => {
                        const totalSlots = Math.max(1, selectedFrameType.slots);
                        const shotIndexForSlot = i;

                        const px = selectedFrameType.paddingX ?? 0.06;
                        const py = selectedFrameType.paddingY ?? 0.06;
                        const gap = selectedFrameType.gap ?? 0.06;
                        const footer = selectedFrameType.footer ?? 0.15;
                        const slotHeight =
                          (1 - py - footer - (totalSlots - 1) * gap) /
                          totalSlots;

                        const left = 50;
                        const top =
                          (py + i * (slotHeight + gap) + slotHeight / 2) * 100;
                        const width = (1 - 2 * px) * 100;
                        const height = slotHeight * 100;

                        return (
                          <div
                            key={i}
                            className="absolute overflow-hidden"
                            style={{
                              left: `${left}%`,
                              top: `${top}%`,
                              width: `${width}%`,
                              height: `${height}%`,
                              transform: "translate(-50%, -50%)",
                              borderRadius:
                                selectedFrameType.category === "polaroid" ||
                                selectedFrameType.category === "none"
                                  ? "0"
                                  : "4px",
                            }}
                          >
                            {shots[shotIndexForSlot] && (
                              <img
                                src={shots[shotIndexForSlot]}
                                className="w-full h-full object-cover"
                              />
                            )}
                            {shots.length === i && pendingShot && (
                              <img
                                src={pendingShot}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Background Frame Review on top of shots */}
                {frameOverlay && (
                  <img
                    src={frameOverlay}
                    alt="frame"
                    className="absolute inset-0 w-full h-full z-20 pointer-events-none"
                  />
                )}
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-4 pb-10">
              <Button
                onClick={retakeShot}
                variant="outline"
                className="bg-white/10 text-white border-white/20 rounded-2xl py-8 font-bold text-lg"
              >
                다시 찍기
              </Button>
              <Button
                onClick={confirmShot}
                className="cotton-gradient text-raccoon-dark rounded-2xl py-8 font-bold text-lg shadow-xl"
              >
                다음으로
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result Overlay */}
      <AnimatePresence>
        {showResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center p-6"
          >
            <div className="flex-1 w-full overflow-y-auto flex flex-col items-center py-8">
              <h2 className="text-white text-2xl font-bold mb-6 font-jua tracking-wider">
                인생네컷 완성! ✨
              </h2>
              <div
                className={cn(
                  "bg-white p-3 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] w-full transform rotate-1 transition-all",
                  isFrameLandscape ? "max-w-[600px]" : "max-w-[300px]",
                )}
              >
                <canvas
                  ref={resultCanvasRef}
                  className="rounded-xl shadow-inner bg-gray-50"
                  style={{
                    width: "100%",
                    height: "auto",
                    aspectRatio: selectedFrameType.canvasSize
                      ? `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`
                      : selectedFrameType.ratio
                        ? `1 / ${selectedFrameType.ratio}`
                        : "1 / 1.4",
                  }}
                />
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-4 pb-8">
              <Button
                onClick={() => {
                  if (isSaved) {
                    onBack();
                  } else {
                    setShots([]);
                    setIsSaved(false);
                    setShowResult(false);
                  }
                }}
                variant="outline"
                className="bg-white/10 text-white border-white/20 rounded-2xl py-7 font-bold"
              >
                {isSaved ? "홈으로 가기" : "다시 찍기"}
              </Button>
              <Button
                onClick={() => {
                  const link = document.createElement("a");
                  const category = selectedFrameType?.category;
                  const filename =
                    category === "classic"
                      ? "phosom-4cut.png"
                      : category === "polaroid"
                        ? "phosom-polaroid.png"
                        : "phosom-default.png";
                  link.download = filename;
                  link.href =
                    resultCanvasRef.current?.toDataURL("image/png") || "";
                  link.click();

                  setIsSaved(true);
                }}
                className="cotton-gradient text-raccoon-dark rounded-2xl py-7 font-bold shadow-lg"
              >
                저장하기
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls Overlay - Portrait */}
      {!isLandscapeUI && (
        <div className="absolute bottom-0 left-0 right-0 h-44 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center px-8 pb-10 z-[70]">
          <div className="absolute left-8">
            <button
              onClick={onBack}
              className="p-4 bg-white/10 backdrop-blur-md rounded-2xl text-white border border-white/20 transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
          </div>

          <motion.button
            whileTap={{ scale: 0.8 }}
            onClick={handleCaptureClick}
            disabled={
              (selectedFrameType &&
                shots.length >= (selectedFrameType.slots || 1)) ||
              countdown !== null ||
              needsLandscape
            }
            className={cn(
              "w-28 h-28 bg-white rounded-full p-2 border-[12px] border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.3)] relative group",
              (selectedFrameType &&
                shots.length >= (selectedFrameType.slots || 1)) ||
                countdown !== null ||
                needsLandscape
                ? "opacity-50 grayscale"
                : "transition-transform",
            )}
          >
            <div className="w-full h-full bg-white rounded-full border-4 border-black/5 flex items-center justify-center overflow-hidden">
              {countdown !== null ? (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="text-3xl font-black text-cotton-pink"
                >
                  {countdown}
                </motion.div>
              ) : (
                <div className="w-14 h-14 rounded-full border-2 border-cotton-pink/30 transition-colors flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-cotton-pink/10" />
                </div>
              )}
            </div>
            {/* Shutter Ring Animation */}
            {countdown !== null && (
              <div className="absolute inset-x-0 inset-y-0 -m-[12px] pointer-events-none">
                <svg className="w-[112px] h-[112px] -rotate-90">
                  <circle
                    cx="56"
                    cy="56"
                    r="50"
                    fill="none"
                    stroke="rgba(232, 96, 60, 0.1)"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="56"
                    cy="56"
                    r="50"
                    fill="none"
                    stroke="#E8603C"
                    strokeWidth="12"
                    strokeDasharray="314.16"
                    initial={{ strokeDashoffset: 314.16 }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{ duration: 3, ease: "linear" }}
                  />
                </svg>
              </div>
            )}
          </motion.button>
        </div>
      )}

      {/* Controls Overlay - Landscape */}
      {isLandscapeUI && (
        <div className="absolute right-0 top-0 bottom-0 w-28 bg-gradient-to-l from-black/80 to-transparent flex flex-col items-center justify-center gap-6 z-[70]">
          <motion.button
            whileTap={{ scale: 0.8 }}
            onClick={handleCaptureClick}
            disabled={
              (selectedFrameType &&
                shots.length >= (selectedFrameType.slots || 1)) ||
              countdown !== null
            }
            className={cn(
              "w-20 h-20 bg-white rounded-full p-2 border-[10px] border-white/20 shadow-[0_0_40px_rgba(255,255,255,0.3)] relative",
              (selectedFrameType &&
                shots.length >= (selectedFrameType.slots || 1)) ||
                countdown !== null
                ? "opacity-50 grayscale"
                : "",
            )}
          >
            <div className="w-full h-full bg-white rounded-full border-4 border-black/5 flex items-center justify-center overflow-hidden">
              {countdown !== null ? (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="text-2xl font-black text-cotton-pink"
                >
                  {countdown}
                </motion.div>
              ) : (
                <div className="w-10 h-10 rounded-full border-2 border-cotton-pink/30 flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full bg-cotton-pink/10" />
                </div>
              )}
            </div>
            {countdown !== null && (
              <div className="absolute inset-x-0 inset-y-0 -m-[10px] pointer-events-none">
                <svg className="w-[100px] h-[100px] -rotate-90">
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="rgba(232,96,60,0.1)"
                    strokeWidth="10"
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="#E8603C"
                    strokeWidth="10"
                    strokeDasharray="276.46"
                    initial={{ strokeDashoffset: 276.46 }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{ duration: 3, ease: "linear" }}
                  />
                </svg>
              </div>
            )}
          </motion.button>
        </div>
      )}

      {/* Frame Selection Overlay */}
      <AnimatePresence>
        {isSelectingFrame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/20 backdrop-blur-md z-[100] flex items-center justify-center p-6"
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
                  {selectorStep === "polaroid" && "폴라로이드 스타일"}
                  {selectorStep === "none" && "비율 선택"}
                </h3>
                <p className="text-sm text-gray-400 font-medium">
                  {selectorStep === "main" && "어떤 스타일로 촬영할까요?"}
                  {selectorStep === "polaroid" && "원하는 사이즈를 골라보세요."}
                  {selectorStep === "none" && "원하는 비율을 선택하세요."}
                </p>
              </div>

              <div className="space-y-4">
                {selectorStep === "main" && (
                  <div className="grid gap-3">
                    {frameData && (
                      <button
                        onClick={() => {
                          setSelectedFrameType(frameData.type);
                          setIsSelectingFrame(false);
                        }}
                        className="flex items-center gap-6 p-5 rounded-3xl bg-cotton-pink/10 border-2 border-cotton-pink/30 text-left group transition-all"
                      >
                        <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center text-3xl transition-transform">
                          ✨
                        </div>
                        <div>
                          <h4 className="font-black text-gray-900 text-lg leading-tight">
                            내가 만든 프레임
                          </h4>
                          <p className="text-[10px] text-cotton-pink font-bold uppercase tracking-wider mt-1">
                            Direct from Editor
                          </p>
                        </div>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setSelectedFrameType(
                          FRAME_TYPES.find((f) => f.id === "classic-4")!,
                        );
                        setFrameOverlay(null);
                        setIsSelectingFrame(false);
                      }}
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
                          Classic 4-Cut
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
                          Aspect Ratios
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {selectorStep === "polaroid" && (
                  <div className="grid gap-3">
                    <button
                      onClick={() => {
                        setSelectedFrameType(
                          FRAME_TYPES.find(
                            (f) => f.id === "polaroid-standard",
                          )!,
                        );
                        setFrameOverlay(null);
                        setIsSelectingFrame(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        📱
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-base">
                          직사각형 폴라로이드
                        </h4>
                        <p className="text-[10px] text-gray-400 font-bold tracking-tight">
                          5.4 X 8.6cm
                        </p>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFrameType(
                          FRAME_TYPES.find((f) => f.id === "polaroid-square")!,
                        );
                        setFrameOverlay(null);
                        setIsSelectingFrame(false);
                      }}
                      className="flex items-center gap-5 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all text-left"
                    >
                      <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl">
                        ⏹️
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-base">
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
                    {FRAME_TYPES.filter((f) => f.category === "none").map(
                      (type) => (
                        <button
                          key={type.id}
                          onClick={() => {
                            setSelectedFrameType(type);
                            setFrameOverlay(null);
                            setIsSelectingFrame(false);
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
                    onClick={() => setIsSelectingFrame(false)}
                    className="w-full text-gray-400 font-bold rounded-full"
                  >
                    닫기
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
