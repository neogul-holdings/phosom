import React from "react";
import { ArrowUp, ArrowDown, Plus } from "lucide-react";
import { ScrollArea } from "../../../ui/scroll-area";
import { STICKERS } from "../../constants";

interface StickerPanelProps {
  selectedObject: any | null;
  onUpdateOrder: (direction: "up" | "down") => void;
  onShowStickerModal: () => void;
  onShowBgRemovalModal: () => void;
  onAddSticker: (emoji: string) => void;
}

export default function StickerPanel({
  selectedObject,
  onUpdateOrder,
  onShowStickerModal,
  onShowBgRemovalModal,
  onAddSticker,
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
                onClick={() => onUpdateOrder("up")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
              >
                <ArrowUp size={12} />
              </button>
              <button
                onClick={() => onUpdateOrder("down")}
                className="p-1.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-gray-100"
              >
                <ArrowDown size={12} />
              </button>
            </div>
          )}
          <button
            onClick={onShowStickerModal}
            className="text-[10px] font-black text-[#E55737]"
          >
            더보기 {">"}
          </button>
        </div>
      </div>
      <ScrollArea className="w-full">
        <div className="flex gap-3 pb-2 items-center">
          <button
            onClick={onShowBgRemovalModal}
            className="w-16 h-16 bg-[#E55737]/10 rounded-2xl p-2 hover:bg-[#E55737]/20 transition-colors flex-shrink-0 border-2 border-dashed border-[#E55737]/30 flex flex-col items-center justify-center gap-1"
          >
            <Plus size={20} className="text-[#E55737]" />
          </button>
          {STICKERS.slice(0, 10).map((emoji, i) => (
            <button
              key={i}
              onClick={() => onAddSticker(emoji)}
              className="w-16 h-16 bg-gray-50 rounded-2xl text-3xl hover:bg-gray-100 flex-shrink-0 flex items-center justify-center shadow-sm"
            >
              {emoji}
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
