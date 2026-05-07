import React, { useState } from "react";
import { ArrowUp, ArrowDown, Scissors, Image as ImageIcon, Trash2, Plus, X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Canvas } from "fabric";
import type { AssetResponse } from "@/lib/api/types";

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
}: StickerPanelProps) {
  const [showOptions, setShowOptions] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
          추천 스티커
        </p>
        <div className="flex items-center gap-2">
          {selectedObject && (selectedObject as any).name === "sticker" && (
            <div className="flex gap-1 mr-2">
              <button
                onClick={() => updateOrder("up")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
                title="앞으로"
              >
                <ArrowUp size={12} />
              </button>
              <button
                onClick={() => updateOrder("down")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
                title="뒤로"
              >
                <ArrowDown size={12} />
              </button>
              <button
                onClick={deleteSelected}
                className="p-1.5 rounded-lg bg-red-50 border border-red-100 hover:bg-red-100 text-red-500"
                title="삭제"
              >
                <Trash2 size={12} />
              </button>
            </div>
          )}
          <button
            onClick={onOpenStickerModal}
            className="text-[10px] font-black text-[#E55737]"
          >
            더보기 {">"}
          </button>
        </div>
      </div>
      <ScrollArea className="w-full">
        <div className="flex gap-3 pb-2 items-center">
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
          {[
            ...myStickers.map(url => ({ id: url, imageUrl: url })),
            ...serverAssets,
            ...publicAssets
          ].filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i) // deduplicate
           .slice(0, 10).map((asset, i) => (
            <button
              key={asset.id || i}
              onClick={() => onAddSticker(asset.imageUrl)}
              className="w-16 h-16 bg-white border border-gray-50 rounded-2xl hover:border-cotton-pink flex-shrink-0 flex items-center justify-center shadow-sm p-1 overflow-hidden"
            >
              <img src={asset.imageUrl} alt={"sticker"} className="w-full h-full object-contain" />
            </button>
          ))}
          {(myStickers.length === 0 && serverAssets.length === 0 && publicAssets.length === 0) && (
            <div className="flex items-center text-xs text-gray-400 px-4 whitespace-nowrap">에셋이 없습니다.</div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
