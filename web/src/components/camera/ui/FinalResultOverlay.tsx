import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FrameType } from "../types";
import { RefObject } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
import { photosApi } from "@/lib/api/photos";
import { toast } from "sonner";
import { Download, CloudUpload, RotateCcw, Home, RefreshCw } from "lucide-react";

interface FinalResultOverlayProps {
  showResult: boolean;
  isFrameLandscape: boolean;
  selectedFrameType: FrameType | null;
  resultCanvasRef: RefObject<HTMLCanvasElement>;
  frameData: { id: number | null; url: string; type: any } | null;
  isSaved: boolean;
  onBack: () => void;
  resetCapture: () => void;
  setIsSaved: (saved: boolean) => void;
}

export function FinalResultOverlay({
  showResult,
  isFrameLandscape,
  selectedFrameType,
  resultCanvasRef,
  frameData,
  isSaved,
  onBack,
  resetCapture,
  setIsSaved,
}: FinalResultOverlayProps) {
  const { isAuthenticated } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isServerSaved, setIsServerSaved] = useState(false);

  if (!showResult || !selectedFrameType) return null;

  const handleDownload = () => {
    const canvas = resultCanvasRef.current;
    if (!canvas) return;

    const link = document.createElement("a");
    const category = selectedFrameType?.category;
    const filename =
      category === "classic"
        ? "phosom-4cut.png"
        : category === "polaroid"
          ? "phosom-polaroid.png"
          : "phosom-default.png";
    
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast.success("이미지가 기기에 저장되었습니다.");
    setIsSaved(true);
  };

  const handleSaveToServer = async () => {
    if (!isAuthenticated) {
      toast.error("사진을 저장하려면 로그인이 필요해요! 😊");
      return;
    }

    if (!frameData?.id) {
      console.warn("Save failed: frameData.id is missing", frameData);
      const reason = !frameData ? "프레임 데이터가 없습니다." : (frameData.id === null ? "에디터에서 만든 커스텀 프레임은 먼저 '프레임 저장'을 해야 사진첩에 저장할 수 있어요! 😿" : "프레임 ID를 찾을 수 없습니다.");
      toast.error(reason);
      return;
    }

    const canvas = resultCanvasRef.current;
    if (!canvas) return;

    try {
      setIsSaving(true);
      
      // 1. Canvas to Blob
      const blob = await new Promise<Blob | null>((resolve) => 
        canvas.toBlob((b) => resolve(b), "image/png", 0.9)
      );

      if (!blob) throw new Error("이미지 생성에 실패했습니다.");

      // 2. Get Presigned URL
      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl("PHOTOS", "image/png");

      // 3. Upload to S3
      const file = new File([blob], "photo.png", { type: "image/png" });
      await uploadToPresignedUrl(presignedUrl, file);

      // 4. Create Photo record in DB
      await photosApi.createPhoto({
        frameId: frameData.id,
        imageUrl: fileUrl
      });

      toast.success("내 사진첩에 소중하게 저장되었습니다! ✨");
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
        className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center p-6 backdrop-blur-sm"
      >
        <div className="flex-1 w-full flex flex-col items-center justify-center min-h-0">
          <motion.h2 
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-white text-2xl font-black mb-6 font-jua tracking-widest shrink-0 text-transparent bg-clip-text bg-gradient-to-r from-white to-white/60"
          >
            인생네컷 완성! ✨
          </motion.h2>
          
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white p-2.5 rounded-[2.5rem] shadow-[0_40px_100px_rgba(0,0,0,0.8)] transition-all flex items-center justify-center overflow-hidden border border-white/20"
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
              maxHeight: "65vh",
            }}
          >
            <canvas
              ref={resultCanvasRef}
              className="rounded-[1.8rem] shadow-inner bg-gray-50 object-contain w-full h-full"
            />
          </motion.div>
        </div>

        <div className="w-full flex flex-col gap-3 mt-10 pb-8">
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={() => isSaved ? onBack() : resetCapture()}
              variant="outline"
              className="bg-white/5 text-white border-white/10 hover:bg-white/10 rounded-[1.5rem] py-8 font-black text-lg transition-all active:scale-95 flex gap-2"
            >
              {isSaved ? <Home size={22} /> : <RotateCcw size={22} />}
              {isSaved ? "홈으로" : "다시 찍기"}
            </Button>
            
            <Button
              onClick={handleDownload}
              variant="outline"
              className="bg-white/5 text-white border-white/10 hover:bg-white/10 rounded-[1.5rem] py-8 font-black text-lg transition-all active:scale-95 flex gap-2"
            >
              <Download size={22} />
              기기에 저장
            </Button>
          </div>

          <Button
            onClick={handleSaveToServer}
            disabled={isSaving || isServerSaved}
            className={cn(
              "w-full rounded-[1.5rem] py-9 font-black text-xl shadow-2xl transition-all active:scale-[0.98] flex gap-3",
              isServerSaved 
                ? "bg-green-500 text-white cursor-default" 
                : "cotton-gradient text-raccoon-dark hover:brightness-110"
            )}
          >
            {isSaving ? (
              <RefreshCw className="animate-spin" size={24} />
            ) : (
              <CloudUpload size={24} />
            )}
            {isSaving ? "저장 중..." : isServerSaved ? "사진첩 저장 완료!" : "내 사진첩에 저장하기"}
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
