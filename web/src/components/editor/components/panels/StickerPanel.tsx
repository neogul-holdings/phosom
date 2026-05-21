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
  const isStickerSelected = selectedObject && (selectedObject as any).name === "sticker";

  const allAssets = [
    ...myStickers.map(url => ({ id: url, imageUrl: url })),
    ...serverAssets,
    ...publicAssets
  ].filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i);

  return (
    <div className="space-y-6">
      {/* [1] 레이어 순서 및 삭제 도구 (스티커 선택 시 표시) */}
      {isStickerSelected && (
        <div className="grid grid-cols-3 gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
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
          <button
            onClick={deleteSelected}
            className="h-10 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center gap-2 text-[10px] font-black text-red-600 transition-all border border-red-100 active:scale-95"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}

      {/* [2] 스티커 추가 도구 섹션 */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <p className="text-[10px] font-black text-gray-500">새 스티커 추가</p>
        {!showOptions ? (
          <button
            onClick={() => setShowOptions(true)}
            className="w-full h-16 bg-white rounded-xl border border-dashed border-gray-200 flex items-center justify-center gap-2 group hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <Plus size={18} className="text-[#E55737]" />
            <span className="text-[10px] font-black text-gray-600">내 사진으로 스티커 만들기</span>
          </button>
        ) : (
          <div className="flex gap-2 animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => { onOpenAssetCreation("remove-bg"); setShowOptions(false); }}
              className="flex-1 h-16 bg-white rounded-xl border border-gray-100 flex flex-col items-center justify-center gap-1 shadow-sm hover:bg-gray-50 transition-all"
            >
              <Scissors size={16} className="text-[#E55737]" />
              <span className="text-[9px] font-black text-gray-600">배경 제거</span>
            </button>
            <button
              onClick={() => { onOpenAssetCreation("normal"); setShowOptions(false); }}
              className="flex-1 h-16 bg-white rounded-xl border border-gray-100 flex flex-col items-center justify-center gap-1 shadow-sm hover:bg-gray-50 transition-all"
            >
              <ImageIcon size={16} className="text-gray-400" />
              <span className="text-[9px] font-black text-gray-600">원본 등록</span>
            </button>
            <button
              onClick={() => setShowOptions(false)}
              className="w-10 h-16 flex items-center justify-center text-gray-300 hover:text-gray-500"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {/* [3] 스티커 라이브러리 섹션 */}
      <div className="space-y-3">
        <div className="flex justify-between items-center px-1">
          <p className="text-[10px] font-black text-gray-500">내 스티커 및 추천</p>
          <button onClick={onOpenStickerModal} className="text-[10px] font-black text-[#E55737] hover:underline">
            전체보기 {">"}
          </button>
        </div>

        <ScrollArea className="w-full">
          <div className="flex gap-2 pb-2">
            {allAssets.length > 0 ? (
              allAssets.slice(0, 15).map((asset, i) => (
                <button
                  key={asset.id || i}
                  onClick={() => onAddSticker(asset.imageUrl)}
                  className="w-14 h-14 bg-white border border-gray-100 rounded-xl hover:border-[#E55737]/30 flex-shrink-0 flex items-center justify-center shadow-sm p-1.5 overflow-hidden transition-all active:scale-95"
                >
                  <img src={asset.imageUrl} alt="sticker" className="w-full h-full object-contain" />
                </button>
              ))
            ) : (
              <div className="w-full h-14 flex items-center justify-center border border-dashed border-gray-200 rounded-xl text-[10px] text-gray-400 font-medium">
                사용 가능한 스티커가 없습니다.
              </div>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
