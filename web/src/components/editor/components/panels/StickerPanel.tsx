import React, { useState } from "react";
import { ArrowUp, ArrowDown, Scissors, Image as ImageIcon, Trash2, Plus, X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Canvas } from "fabric";
import type { AssetResponse } from "@/lib/api/types";
import { cn } from "@/lib/utils";

interface StickerPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
  onOpenStickerModal: () => void;
  onOpenAssetCreation: (mode: "remove-bg" | "normal") => void;
  onAddSticker: (emojiOrUrl: string) => void;
  serverAssets: AssetResponse[];
  myStickers: string[];
  publicAssets: AssetResponse[];
  likedAssets: AssetResponse[];
}

export default function StickerPanel({
  fabricCanvas,
  selectedObject,
  updateOrder,
  deleteSelected,
  onOpenStickerModal,
  onOpenAssetCreation,
  onAddSticker,
  serverAssets,
  myStickers,
  publicAssets,
  likedAssets,
}: StickerPanelProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "liked">("all");

  // 현재 탭에 따라 보여줄 스티커 목록 필터링
  // 전체: 내 스티커 + 서버 스티커 + 공용 스티커 (중복 제거)
  // 좋아요: 좋아요 누른 스티커 목록
  const displayStickers = activeTab === "all"
    ? [
        ...myStickers.map(url => ({ id: url, imageUrl: url } as any)),
        ...serverAssets,
        ...publicAssets
      ].filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i)
    : likedAssets;

  return (
    <div className="space-y-4">
      {/* 
        [해결] 헤더 영역의 높이를 h-10(40px)으로 고정하여 
        스티커 선택 시 레이어 조절 버튼이 나타나도 아래쪽 컴포넌트들이 밀리지 않도록 박제했습니다. 
      */}
      <div className="flex justify-between items-center px-1 h-10 flex-shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setActiveTab("all")}
            className={cn(
              "text-[10px] font-black uppercase tracking-[0.2em] transition-colors",
              activeTab === "all" ? "text-raccoon-dark" : "text-gray-400"
            )}
          >
            추천 스티커
          </button>
          <button
            onClick={() => setActiveTab("liked")}
            className={cn(
              "text-[10px] font-black uppercase tracking-[0.2em] transition-colors",
              activeTab === "liked" ? "text-[#E55737]" : "text-gray-400"
            )}
          >
            좋아요
          </button>
        </div>
        <div className="flex items-center gap-2">
          {/* 스티커 선택 시 나타나는 버튼들 - fade-in 애니메이션 추가 */}
          {selectedObject && (selectedObject as any).name === "sticker" && (
            <div className="flex gap-1 mr-2 animate-in fade-in slide-in-from-right-1 duration-200">
              <button
                onClick={() => updateOrder("up")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100 transition-colors"
                title="앞으로"
              >
                <ArrowUp size={12} />
              </button>
              <button
                onClick={() => updateOrder("down")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100 transition-colors"
                title="뒤로"
              >
                <ArrowDown size={12} />
              </button>
              <button
                onClick={deleteSelected}
                className="p-1.5 rounded-lg bg-red-50 border border-red-100 hover:bg-red-100 text-red-500 transition-colors"
                title="삭제"
              >
                <Trash2 size={12} />
              </button>
            </div>
          )}
          <button
            onClick={onOpenStickerModal}
            className="text-[10px] font-black text-[#E55737] hover:opacity-80 transition-opacity"
          >
            더보기 {">"}
          </button>
        </div>
      </div>
      <ScrollArea className="w-full">
        <div className="flex gap-3 pb-2 items-center">
          {/* 에셋 업로드 옵션은 '전체' 탭에서만 노출 */}
          {activeTab === "all" && (
            <div className="flex-shrink-0">
              {!showOptions ? (
                <button
                  onClick={() => setShowOptions(true)}
                  className="w-16 h-16 bg-[#E55737]/10 rounded-2xl p-2 hover:bg-[#E55737]/20 transition-all border-2 border-dashed border-[#E55737]/30 flex flex-col items-center justify-center gap-1"
                >
                  <Plus size={24} className="text-[#E55737]" />
                </button>
              ) : (
                <div className="flex gap-2 bg-gray-50 p-1 rounded-2xl border border-gray-100 animate-in fade-in zoom-in duration-200">
                  <button
                    onClick={() => {
                      onOpenAssetCreation("remove-bg");
                      setShowOptions(false);
                    }}
                    className="w-14 h-14 bg-white rounded-xl flex flex-col items-center justify-center gap-1 shadow-sm hover:bg-gray-50 transition-colors"
                  >
                    <Scissors size={16} className="text-[#E55737]" />
                    <span className="text-[7px] font-black text-[#E55737]">배경 제거</span>
                  </button>
                  <button
                    onClick={() => {
                      onOpenAssetCreation("normal");
                      setShowOptions(false);
                    }}
                    className="w-14 h-14 bg-white rounded-xl flex flex-col items-center justify-center gap-1 shadow-sm hover:bg-gray-50 transition-colors"
                  >
                    <ImageIcon size={16} className="text-gray-400" />
                    <span className="text-[7px] font-black text-gray-400">그냥 등록</span>
                  </button>
                  <button
                    onClick={() => setShowOptions(false)}
                    className="px-1 text-gray-300 hover:text-gray-500"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          )}

          {displayStickers.slice(0, 15).map((asset, i) => (
            <button
              key={asset.id || i}
              onClick={() => onAddSticker(asset.imageUrl)}
              className="w-16 h-16 bg-white border border-gray-50 rounded-2xl hover:border-cotton-pink flex-shrink-0 flex items-center justify-center shadow-sm p-1 overflow-hidden transition-all hover:scale-105 active:scale-95"
            >
              <img src={asset.imageUrl} alt={asset.title || "sticker"} className="w-full h-full object-contain" />
            </button>
          ))}
          
          {displayStickers.length === 0 && (
            <div className="flex items-center text-[10px] font-black text-gray-400 px-4 whitespace-nowrap py-8">
              {activeTab === "liked" ? "좋아요 표시한 스티커가 없습니다." : "에셋이 없습니다."}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
