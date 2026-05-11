import { useState } from "react";
import { toast } from "sonner";
import { framesApi } from "@/lib/api/frames";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
import { fabricCanvasToDsl } from "@/utils/fabricToDsl";

export interface SavedFrameData {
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

export function useEditorSave() {
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSavingFrame, setIsSavingFrame] = useState(false);
  const [savedFrameInfo, setSavedFrameInfo] = useState<SavedFrameData | null>(null);

  const handleSave = async ({
    fabricCanvas,
    frameName,
    frameDesc,
    frameColor,
    bgImage,
    visibility,
    onSuccess,
  }: {
    fabricCanvas: any;
    frameName: string;
    frameDesc: string;
    frameColor: string;
    bgImage: string | null;
    visibility: string | null;
    onSuccess?: () => void;
  }) => {
    if (!fabricCanvas || isSavingFrame) return;

    try {
      setIsSavingFrame(true);
      toast.loading("프레임을 저장하는 중입니다...", { id: "frame-save" });
      fabricCanvas.discardActiveObject();

      // 0. 유효성 검사
      if (!visibility) {
        toast.error("공개 범위를 선택해주세요.", { id: "frame-save" });
        setIsSavingFrame(false);
        return;
      }
      
      const mappedStatus = 
        visibility === "public" ? "PUBLIC" : 
        visibility === "link" ? "LINK_ONLY" : "PRIVATE";
        
      if (mappedStatus === "PUBLIC" && !frameName.trim()) {
        toast.error("전체 공개 시 프레임 제목은 필수입니다.", { id: "frame-save" });
        setIsSavingFrame(false);
        return;
      }

      // 1. DSL 변환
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

      // 5. 프레임 데이터 구성
      const frameData: SavedFrameData = {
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
      if (onSuccess) onSuccess();
    } catch (error: any) {
      console.error("Frame save failed:", error);
      toast.error(error.message || "프레임 저장 중 오류가 발생했습니다.", { id: "frame-save" });
    } finally {
      setIsSavingFrame(false);
    }
  };

  return {
    saveSuccess,
    setSaveSuccess,
    isSavingFrame,
    setIsSavingFrame,
    savedFrameInfo,
    setSavedFrameInfo,
    handleSave,
  };
}
