import React from "react";
import { ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Canvas } from "fabric";
import type { AssetResponse } from "@/lib/api/types";

interface StickerPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
  onOpenStickerModal: () => void;
  onOpenBgRemovalModal: () => void;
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
  onOpenBgRemovalModal,
  onAddSticker,
  serverAssets,
  myStickers,
  publicAssets,
}: StickerPanelProps) {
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
          <button
            onClick={onOpenBgRemovalModal}
            className="w-16 h-16 bg-[#E55737]/10 rounded-2xl p-2 hover:bg-[#E55737]/20 transition-colors flex-shrink-0 border-2 border-dashed border-[#E55737]/30 flex flex-col items-center justify-center gap-1"
          >
            <Plus size={20} className="text-[#E55737]" />
          </button>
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
