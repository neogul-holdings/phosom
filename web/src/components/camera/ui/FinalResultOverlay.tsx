import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FrameType } from "../types";
import { RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/auth/useAuth";
import { useAuthStore } from "@/store/auth";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
import { photosApi } from "@/lib/api/photos";
import { toast } from "sonner";
import { Download, CloudUpload, ChevronLeft, RefreshCw } from "lucide-react";
import { applyPhotoBranding, canvasToPngBlob } from "@/lib/image/applyPhotoBranding";

/** 기기 저장용: OS 금지 문자 없음, 연속 저장 시 파일명 충돌 완화 */
function phosomResultDownloadBasename(category: string | undefined) {
  if (category === "classic") return "4cut";
  if (category === "polaroid") return "polaroid";
  return "photo";
}

interface FinalResultOverlayProps {
  showResult: boolean;
  isFrameLandscape: boolean;
  selectedFrameType: FrameType | null;
  resultCanvasRef: RefObject<HTMLCanvasElement>;
  frameData: { id: number | null; url: string; type: any } | null;
  isSaved: boolean;
  isComposing?: boolean;
  onBack: () => void;
  resetCapture: () => void;
  setIsSaved: (saved: boolean) => void;
  onGoToMyPage: () => void;
}

export function FinalResultOverlay({
  showResult,
  isFrameLandscape,
  selectedFrameType,
  resultCanvasRef,
  frameData,
  isSaved,
  isComposing = false,
  onBack,
  resetCapture,
  setIsSaved,
  onGoToMyPage,
}: FinalResultOverlayProps) {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const setShowLoginModal = useAuthStore((s) => s.setShowLoginModal);
  const [isSaving, setIsSaving] = useState(false);
  const [isServerSaved, setIsServerSaved] = useState(false);

  if (!showResult || !selectedFrameType) return null;

  const handleDownload = async () => {
    const canvas = resultCanvasRef.current;
    if (!canvas) return;

    const category = selectedFrameType?.category;
    const filename = `phosom-${phosomResultDownloadBasename(category)}-${Date.now()}.png`;

    try {
      let blob: Blob;
      try {
        const branded = await applyPhotoBranding(canvas);
        blob = await canvasToPngBlob(branded);
      } catch (err) {
        console.error("[phosom] applyPhotoBranding failed:", err);
        blob = await canvasToPngBlob(canvas);
        toast.message("워터마크를 붙이지 못해 원본으로 저장했어요");
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);

      toast.success("이미지가 기기에 저장되었습니다.");
      setIsSaved(true);
    } catch {
      toast.error("기기에 저장하지 못했어요");
    }
  };

  const handleSaveToServer = async () => {
    if (isServerSaved) {
      onGoToMyPage();
      return;
    }

    if (!isAuthenticated) {
      setShowLoginModal(true);
      toast.error("로그인이 필요한 기능이에요! 😊");
      return;
    }

    if (!frameData?.id) {
      toast.error("프레임 저장에 실패했어요. 로그인 후 다시 시도해 주세요.");
      return;
    }

    const canvas = resultCanvasRef.current;
    if (!canvas) return;

    try {
      setIsSaving(true);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );

      if (!blob) throw new Error("이미지 생성에 실패했습니다.");

      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl("PHOTOS", "image/jpeg");

      const file = new File([blob], "photo.jpg", { type: "image/jpeg" });
      await uploadToPresignedUrl(presignedUrl, file);

      await photosApi.createPhoto({
        frameId: frameData.id,
        imageUrl: fileUrl
      });

      toast.success("피드에 소중하게 저장되었습니다! ✨");

      // 피드 캐시 무효화 (즉시 반영을 위해)
      queryClient.invalidateQueries({ queryKey: ["users", "me", "photos"] });

      setIsServerSaved(true);
      setIsSaved(true);
    } catch (error) {
      console.error("Failed to save photo:", error);
      toast.error("서버 저장 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center p-6 backdrop-blur-xl"
      >
        {/* 합성 중 로딩 오버레이 — 터치 차단 */}
        {isComposing && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/60 pointer-events-auto">
            <div className="w-12 h-12 rounded-full border-4 border-white/20 border-t-white animate-spin mb-4" />
            <p className="text-white/70 text-sm font-medium">사진 합성 중...</p>
          </div>
        )}
        {/* Top Navigation Bar */}
        <div className="w-full flex items-center justify-between mt-2 mb-4 shrink-0">
          <button
            onClick={onBack}
            className="p-2 -ml-2 text-white/70 hover:text-white transition-colors active:scale-90"
          >
            <ChevronLeft size={32} />
          </button>
          <div className="w-8" /> {/* Placeholder for balance */}
        </div>

        <div className="flex-1 w-full flex flex-col items-center justify-center min-h-0">
          <motion.h2
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-white text-2xl font-black mb-8 tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-white via-white/80 to-white/50 shrink-0"
          >
            반짝이는 기록, 완성 ✨
          </motion.h2>

          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#1A1A1A] p-2 rounded-[2.5rem] shadow-[0_50px_100px_rgba(0,0,0,0.8)] transition-all flex items-center justify-center overflow-hidden border border-white/10"
            style={{
              aspectRatio: (() => {
                if (selectedFrameType?.canvasSize) return `${selectedFrameType.canvasSize.width} / ${selectedFrameType.canvasSize.height}`;
                return selectedFrameType?.ratio ? `1 / ${selectedFrameType.ratio}` : "1 / 1.4";
              })(),
              width: (() => {
                const r = selectedFrameType?.canvasSize
                  ? selectedFrameType.canvasSize.width / selectedFrameType.canvasSize.height
                  : (1 / (selectedFrameType?.ratio || 1.4));
                const screenR = window.innerWidth / window.innerHeight;
                return r < screenR ? "auto" : "100%";
              })(),
              height: (() => {
                const r = selectedFrameType?.canvasSize
                  ? selectedFrameType.canvasSize.width / selectedFrameType.canvasSize.height
                  : (1 / (selectedFrameType?.ratio || 1.4));
                const screenR = window.innerWidth / window.innerHeight;
                return r > screenR ? "auto" : "100%";
              })(),
              maxWidth: "90vw",
              maxHeight: "60vh",
            }}
          >
            <canvas
              ref={resultCanvasRef}
              className="rounded-[1.8rem] shadow-inner bg-[#121212] object-contain w-full h-full"
            />
          </motion.div>
        </div>

        <div className="w-full flex flex-col gap-4 mt-10 pb-8">
          <Button
            onClick={handleSaveToServer}
            disabled={isSaving}
            className={cn(
              "w-full rounded-[2rem] py-10 font-black text-xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] transition-all active:scale-[0.98] flex items-center justify-center gap-3",
              isServerSaved
                ? "bg-emerald-600 text-white hover:brightness-110"
                : "cotton-gradient text-raccoon-dark hover:brightness-105 active:brightness-90"
            )}
          >
            {isSaving ? (
              <RefreshCw className="animate-spin" size={24} />
            ) : isServerSaved ? (
              null
            ) : (
              <CloudUpload size={24} />
            )}
            {isSaving ? "저장 중..." : isServerSaved ? "✨ 피드로 이동하기" : "피드에 저장하기"}
          </Button>

          <Button
            onClick={handleDownload}
            disabled={isComposing}
            variant="ghost"
            className="w-full text-white/50 hover:text-white hover:bg-white/5 rounded-[1.5rem] py-6 font-bold text-base transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Download size={18} className="opacity-50" />
            기기에 저장
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
