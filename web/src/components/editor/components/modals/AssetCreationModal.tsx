import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, ArrowLeft, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import type { ApiResponse } from "@/lib/api/types";
import { filesApi, uploadToPresignedUrl } from "@/lib/api/files";
import { assetsApi } from "@/lib/api/assets";
import { resizeAssetImageShortEdge } from "@/lib/image/compress";
import { exploreStorage } from "@/utils/storage/exploreStorage";
import { TERMS } from "@/lib/constants/terms";

import { ASSET_CATEGORIES, MAX_ASSET_CATEGORY_SELECT } from "@/lib/constants/categories";
import type { EditorInitialAction } from "@/lib/editor/editorInitialAction";

export type AssetVisibility = "public" | "private";

interface AssetCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAction?: EditorInitialAction;
  forcedMode?: "remove-bg" | "normal";
  onStickerCreated: (url: string) => void;
  onAddStickerToCanvas: (url: string) => void;
}

export default function AssetCreationModal({
  isOpen,
  onClose,
  initialAction,
  forcedMode = "remove-bg",
  onStickerCreated,
  onAddStickerToCanvas,
}: AssetCreationModalProps) {
  const [bgRemovalState, setBgRemovalState] = useState<"upload" | "processing" | "result" | "success">("upload");
  const [bgRemovalStep, setBgRemovalStep] = useState<"result" | "info">("result");
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [bgCompareMode, setBgCompareMode] = useState<"before" | "after">("after");

  // API 연동을 위한 추가 상태
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [apiResponse, setApiResponse] = useState<any>(null);

  const [stickerName, setStickerName] = useState("");
  const [stickerDesc, setStickerDesc] = useState("");
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [stickerVisibility, setStickerVisibility] = useState<AssetVisibility | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && initialAction?.startsWith("sticker-upload")) {
      setBgRemovalState("upload");
    }
  }, [isOpen, initialAction]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 1. 파일 크기 제한 체크 (20MB)
    if (file.size > 20 * 1024 * 1024) {
      toast.error("파일 크기가 너무 큽니다. 20MB 이하의 이미지를 선택해주세요.");
      return;
    }

    setBgRemovalState("processing");

    let uploadFile: File;
    try {
      // 2. 짧은 축 1024px 기준 리사이즈 (긴 축은 비율 유지). 짧은 축이 한도 이하면 원본 그대로.
      uploadFile = await resizeAssetImageShortEdge(file);
    } catch (error) {
      console.error("Image resize failed:", error);
      toast.error("이미지를 처리할 수 없어요. 다른 사진으로 시도해주세요.");
      setBgRemovalState("upload");
      return;
    }

    // 원본 미리보기 설정 (리사이즈된 결과 기준 — 누끼 비교 시 좌표/크기 일관성 유지)
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setOriginalImage(result);
      
      if (forcedMode === "normal") {
        setProcessedImage(result);
        setBgRemovalState("result");
      }
    };
    reader.readAsDataURL(uploadFile);

    setRawFile(uploadFile);

    if (forcedMode === "normal") return;

    try {
      // 3. FormData 준비
      const formData = new FormData();
      formData.append("image", uploadFile);

      // 3. AI 배경 제거 API 호출 (Timeout 30초)
      const response = await apiClient.post<ApiResponse<{ imageDataUri: string }>>(
        "/assets/ai-remove",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 30000,
        }
      );

      if (response.data.success) {
        const resultUri = response.data.data.imageDataUri;
        setProcessedImage(resultUri);
        setApiResponse(response.data.data);
        setBgRemovalState("result");
        setBgCompareMode("after");
        toast.success("배경이 성공적으로 제거되었습니다!");
      } else {
        throw new Error(response.data.message || "배경 제거 실패");
      }
    } catch (error: any) {
      console.error("Background removal failed:", error);
      
      const status = error.response?.status;
      if (status === 401) {
        toast.error("인증이 만료되었습니다. 다시 로그인해주세요.");
      } else if (status === 504) {
        toast.error("처리 시간이 초과되었습니다. 다시 시도해주세요.");
      } else {
        toast.error(error.message || "AI 배경 제거 중 오류가 발생했습니다.");
      }
      
      setBgRemovalState("upload");
      setRawFile(null);
    }
  };

  const handleModalClose = () => {
    setBgRemovalState("upload");
    setBgRemovalStep("result");
    setOriginalImage(null);
    setProcessedImage(null);
    setStickerName("");
    setStickerDesc("");
    setCategoryIds([]);
    setStickerVisibility(null);
    setRawFile(null);
    setApiResponse(null);
    onClose();
  };

  const handleComplete = async () => {
    if (!processedImage) return;

    // 1. 유효성 검사
    if (!stickerVisibility || isSubmitting) {
      toast.error("공개 범위를 선택해주세요.");
      return;
    }

    const mappedStatus = stickerVisibility === "public" ? "PUBLIC" : "PRIVATE";
    
    if (mappedStatus === "PUBLIC" && !stickerName.trim()) {
      toast.error("전체 공개 시 스티커 제목은 필수입니다.");
      return;
    }

    try {
      setIsSubmitting(true);
      toast.loading("스티커를 서버에 저장 중입니다...", { id: "asset-upload" });

      // 2. Data URL을 Blob으로 변환 (더 안정적인 방식)
      const res = await fetch(processedImage);
      const blob = await res.blob();
      const fileType = blob.type || "image/png";
      const file = new File([blob], `asset_${Date.now()}.png`, { type: fileType });

      // 3. S3 업로드를 위한 Presigned URL 발급 (Prefix: ASSETS)
      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl("ASSETS", fileType);

      // 4. S3에 실제 파일 업로드 (PUT 요청) - presignedUrl 사용
      await uploadToPresignedUrl(presignedUrl, file);

      // 5. 스티커 등록 API 호출 - fileUrl(CloudFront) 사용
      const assetRequest = {
        title: stickerName || "이름 없는 스티커",
        description: stickerDesc,
        imageUrl: fileUrl,
        isPublic: mappedStatus,
        categoryIds: categoryIds,
      };

      const response = await assetsApi.create(assetRequest);

      toast.success("스티커가 안전하게 보관되었습니다!", { id: "asset-upload" });
      
      // 탐색 화면 및 관련 캐시 초기화 및 스티커 탭 힌트 설정
      exploreStorage.setTabHint("assets", "전체");
      
      // 6. 성공 후 처리
      onStickerCreated(fileUrl);
      if (!initialAction?.startsWith("sticker-upload")) {
        onAddStickerToCanvas(fileUrl);
        handleModalClose();
      } else {
        setBgRemovalState("success");
      }
    } catch (error: any) {
      console.error("Asset registration failed:", error);
      toast.error(error.message || "스티커 등록 중 오류가 발생했습니다.", { id: "asset-upload" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickComplete = async () => {
    if (!processedImage || isSubmitting) return;

    try {
      setIsSubmitting(true);
      toast.loading("스티커를 준비 중입니다...", { id: "asset-upload" });

      const res = await fetch(processedImage);
      const blob = await res.blob();
      const fileType = blob.type || "image/png";
      const file = new File([blob], `asset_${Date.now()}.png`, { type: fileType });

      const { presignedUrl, fileUrl } = await filesApi.getPresignedUrl("ASSETS", fileType);
      await uploadToPresignedUrl(presignedUrl, file);

      const assetRequest = {
        title: "이름 없는 스티커",
        description: "",
        imageUrl: fileUrl,
        isPublic: "PRIVATE" as const,
        categoryIds: [],
      };

      await assetsApi.create(assetRequest);

      toast.success("스티커가 비공개로 저장되었습니다!", { id: "asset-upload" });
      exploreStorage.setTabHint("assets", "전체");
      
      onStickerCreated(fileUrl);
      if (!initialAction?.startsWith("sticker-upload")) {
        onAddStickerToCanvas(fileUrl);
        handleModalClose();
      } else {
        setBgRemovalState("success");
      }
    } catch (error: any) {
      console.error("Quick asset registration failed:", error);
      toast.error(error.message || "스티커 등록 중 오류가 발생했습니다.", { id: "asset-upload" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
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
                  onClick={() => {
                    setBgRemovalStep("result");
                  }}
                  className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
                >
                  <ArrowLeft size={24} />
                </button>
              )}
              <h2 className="text-lg font-bold text-raccoon-dark">
                {bgRemovalState === "success" ? "등록 완료" : (bgRemovalStep === "info" ? TERMS.ASSET.INFO : TERMS.ASSET.CREATE)}
              </h2>
            </div>
            <button
              onClick={handleModalClose}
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
                  <h3 className="text-lg font-bold text-raccoon-dark mb-2">이미지 업로드</h3>
                  <p className="text-sm text-gray-400">
                    {forcedMode === "normal" ? (
                      <>앨범에서 사진을 선택하면<br />바로 스티커로 등록할 수 있습니다.</>
                    ) : (
                      <>앨범에서 사진을 선택하면<br />자동으로 배경이 제거됩니다.</>
                    )}
                  </p>
                </div>
              </div>
            )}

            {bgRemovalState === "processing" && (
              <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                <div className="relative w-24 h-24">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="absolute inset-0 border-4 border-gray-100 border-t-cotton-pink rounded-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-2xl">✨</div>
                </div>
                <p className="text-lg font-bold text-raccoon-dark animate-pulse">배경을 지우는 중...</p>
              </div>
            )}

            {bgRemovalState === "result" && originalImage && processedImage && (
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
                          backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
                        }}
                      />
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={bgCompareMode}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          src={bgCompareMode === "before" ? originalImage : processedImage}
                          alt="result"
                          className="absolute inset-0 w-full h-full object-contain p-4 transition-all"
                        />
                      </AnimatePresence>
                      {forcedMode !== "normal" && (
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm rounded-full p-1 flex shadow-lg z-20">
                          <button
                            onClick={() => setBgCompareMode("before")}
                            className={cn(
                              "px-4 py-1.5 rounded-full text-xs font-bold transition-colors",
                              bgCompareMode === "before" ? "bg-raccoon-dark text-white" : "text-gray-500 hover:text-raccoon-dark"
                            )}
                          >원본</button>
                          <button
                            onClick={() => setBgCompareMode("after")}
                            className={cn(
                              "px-4 py-1.5 rounded-full text-xs font-bold transition-colors",
                              bgCompareMode === "after" ? "bg-cotton-pink text-white" : "text-gray-500 hover:text-cotton-pink"
                            )}
                          >{TERMS.BG_REMOVAL.LABEL}</button>
                        </div>
                      )}
                    </div>
                    <div className="w-full flex flex-col gap-4 pt-4">
                      <div className="flex gap-3">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setBgRemovalState("upload");
                            setOriginalImage(null);
                            setProcessedImage(null);
                          }}
                          className="flex-1 rounded-xl py-6 font-bold border-2 border-gray-200 text-gray-600 hover:bg-gray-50"
                        >다시 하기</Button>
                        {!initialAction?.startsWith("sticker-upload") && (
                          <Button
                            variant="outline"
                            onClick={handleQuickComplete}
                            disabled={isSubmitting}
                            className="flex-1 rounded-xl py-6 font-bold border-2 border-cotton-pink/30 text-cotton-pink hover:bg-cotton-pink/5"
                          >바로 사용하기</Button>
                        )}
                        <Button
                          onClick={() => setBgRemovalStep("info")}
                          className="flex-1 rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl transition-transform active:scale-95"
                        >등록하기</Button>
                      </div>
                      {!initialAction?.startsWith("sticker-upload") && (
                        <p className="text-[10px] text-gray-400 text-center leading-relaxed">
                          '바로 사용하기'는 비공개로 저장되며,<br />
                          나중에 '내 제작소'에서 공개 설정 및 정보를 수정할 수 있어요.
                        </p>
                      )}
                    </div>
                  </div>

                ) : (
                  <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-gray-400 ml-1">{TERMS.ASSET.TITLE}</label>
                      <Input
                        placeholder="예: 귀여운 너구리"
                        value={stickerName}
                        onChange={(e) => setStickerName(e.target.value)}
                        className="bg-white border-gray-100 h-14 rounded-2xl text-raccoon-dark placeholder:text-gray-300 focus-visible:ring-cotton-pink shadow-sm"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-gray-400 ml-1">상세 설명</label>
                      <textarea
                        placeholder={`${TERMS.ASSET.NAME}에 대한 설명을 적어주세요.`}
                        value={stickerDesc}
                        onChange={(e) => setStickerDesc(e.target.value)}
                        className="w-full bg-white border border-gray-100 rounded-2xl p-4 h-32 text-raccoon-dark placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-cotton-pink resize-none shadow-sm"
                      />
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between ml-1">
                        <label className="text-sm font-bold text-gray-400">카테고리</label>
                        {MAX_ASSET_CATEGORY_SELECT > 1 && (
                          <span className="text-[10px] text-gray-300">최대 {MAX_ASSET_CATEGORY_SELECT}개</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ASSET_CATEGORIES.map((cat) => (
                          <Badge
                            key={cat.id}
                            className={cn(
                              "px-4 py-2 rounded-full border-none cursor-pointer transition-all shadow-sm",
                              categoryIds.includes(cat.id) ? "bg-cotton-pink text-white" : "bg-white text-gray-400 hover:bg-gray-50"
                            )}
                            onClick={() => {
                              const isOther = cat.id === 7;
                              if (categoryIds.includes(cat.id)) {
                                setCategoryIds(categoryIds.filter((id) => id !== cat.id));
                              } else {
                                // '기타'를 선택하는 경우: 기존 선택 모두 해제하고 '기타'만 선택
                                if (isOther) {
                                  setCategoryIds([7]);
                                  return;
                                }
                                
                                // 일반 카테고리를 선택하는 경우: '기타'가 이미 선택되어 있으면 '기타'를 해제
                                let newIds = categoryIds.filter(id => id !== 7);

                                if (newIds.length >= MAX_ASSET_CATEGORY_SELECT) {
                                  if (MAX_ASSET_CATEGORY_SELECT === 1) {
                                    newIds = [cat.id];
                                  } else {
                                    toast.error(`카테고리는 최대 ${MAX_ASSET_CATEGORY_SELECT}개까지 선택할 수 있어요.`);
                                    return;
                                  }
                                } else {
                                  newIds = [...newIds, cat.id];
                                }
                                setCategoryIds(newIds);
                              }
                            }}
                          >{cat.name}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-4">
                      <label className="text-sm font-bold text-gray-400 ml-1">공개 범위</label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["public", "private"] as AssetVisibility[]).map((id) => (
                          <button
                            key={id}
                            onClick={() => setStickerVisibility(id)}
                            className={cn(
                              "py-4 rounded-2xl text-sm font-bold transition-all border-2 shadow-sm",
                              stickerVisibility === id ? "bg-cotton-pink/10 border-cotton-pink text-cotton-pink" : "bg-white border-transparent text-gray-400 hover:border-gray-100"
                            )}
                          >{id === "public" ? "전체 공개" : "비공개"}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-3 pt-4">
                      <Button
                        variant="ghost"
                        onClick={() => setBgRemovalStep("result")}
                        className="flex-1 rounded-xl py-6 font-bold text-gray-400"
                      >취소</Button>
                      <Button
                        onClick={handleComplete}
                        disabled={isSubmitting}
                        className="flex-2 rounded-xl py-6 font-bold cotton-gradient text-white shadow-xl transition-transform active:scale-95 flex items-center justify-center gap-2"
                      >
                        {isSubmitting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                        등록 완료
                      </Button>
                    </div>
                  </div>
                )}
              </div>

            )}

            {bgRemovalState === "success" && processedImage && (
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
                
                <h3 className="text-2xl font-black text-raccoon-dark mb-2">등록 완료!</h3>
                <p className="text-gray-500 text-center mb-10 leading-relaxed px-4">
                  {TERMS.ASSET.SUCCESS}<br />
                  이제 탐색 화면이나 제작소에서 사용할 수 있어요.
                </p>

                <div className="w-full aspect-square max-w-[220px] rounded-[2.5rem] bg-gray-50 p-6 mb-12 shadow-sm border border-gray-100 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(#E8603C 1px, transparent 1px)", backgroundSize: "16px 16px" }} />
                  <img src={processedImage} alt="registered asset" className="w-full h-full object-contain relative z-10 drop-shadow-xl" />
                </div>

                <div className="w-full space-y-3">
                  <Button
                    onClick={handleModalClose}
                    className="w-full rounded-2xl py-8 font-black text-lg cotton-gradient text-white shadow-[0_10px_30px_rgba(232,96,60,0.3)] active:scale-95 transition-transform"
                  >
                    탐색으로 돌아가기
                  </Button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
