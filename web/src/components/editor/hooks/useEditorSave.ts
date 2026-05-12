import { useState } from "react";
import { toast } from "sonner";
import { framesApi } from "@/lib/api/frames";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
import { fabricCanvasToDsl } from "@/utils/fabricToDsl";
import { extractMetadataFromDsl } from "@/utils/dslUtils";

export interface SavedFrameData {
  id: number;
  shareId: string;
  url: string;
  isPublic: "PUBLIC" | "LINK_ONLY" | "PRIVATE";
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
    categoryIds,
    editingFrameId,
    editingFrameShareId,
    onSuccess,
  }: {
    fabricCanvas: any;
    frameName: string;
    frameDesc: string;
    frameColor: string;
    bgImage: string | null;
    visibility: string | null;
    categoryIds: number[];
    editingFrameId?: number | null;
    editingFrameShareId?: string | null;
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
      const dsl = fabricCanvasToDsl(fabricCanvas, {
        name: frameName || "이름 없는 프레임",
        frameBackground: frameColor,
      });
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

      // 4. API 등록 또는 수정
      let response;
      const requestData = {
        title: frameName || "이름 없는 프레임",
        description: frameDesc,
        imageUrl: fileUrl,
        recipeJson: recipeJson,
        isPublic: mappedStatus,
        categoryIds: categoryIds || [],
        price: 0
      };

      if (editingFrameId) {
        await framesApi.update(editingFrameId, requestData);
        response = {
          id: editingFrameId,
          shareId: editingFrameShareId || "",
          title: requestData.title,
          isPublic: requestData.isPublic,
          createdAt: new Date().toISOString()
        };
      } else {
        response = await framesApi.create(requestData);
      }

      toast.success("프레임이 성공적으로 저장되었습니다!", { id: "frame-save" });
      const shareId = response.shareId;
      // [수정] 주소창 대신 세션 저장소를 사용하여 뒤로가기 시의 내비게이션 충돌 방지
      sessionStorage.setItem("phosom.pending_use_frame", shareId);

      // 5. 프레임 데이터 구성 (유틸리티 사용)
      const metadata = extractMetadataFromDsl(dsl);
      
      const frameData: SavedFrameData = {
        id: response.id,
        shareId,
        url: fileUrl,
        isPublic: mappedStatus,
        backgroundColor: frameColor,
        backgroundImage: bgImage ?? undefined,
        type: {
          id: `custom-${shareId}`,
          name: frameName || "커스텀 프레임",
          slots: metadata.slotsCount,
          slotData: metadata.slotData,
          canvasSize: metadata.canvasSize,
          ratio: metadata.ratio,
          category: 'custom',
          operations: metadata.operations,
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
