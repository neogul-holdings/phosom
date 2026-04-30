import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { STICKERS } from "../constants";

interface StickerBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  myStickers: string[];
  onSelectSticker: (sticker: string) => void;
}

export default function StickerBrowserModal({
  isOpen,
  onClose,
  myStickers,
  onSelectSticker,
}: StickerBrowserModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="absolute inset-0 z-[110] flex flex-col bg-white"
        >
          <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-20">
            <h2 className="text-lg font-bold text-raccoon-dark">
              스티커 탐색
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
            >
              <X size={24} />
            </button>
          </header>
          <ScrollArea className="flex-1 p-6">
            <div className="space-y-8 pb-32">
              {myStickers.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    내 스티커
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {myStickers.map((src, i) => (
                      <button
                        key={`my-${i}`}
                        onClick={() => {
                          onSelectSticker(src);
                          onClose();
                        }}
                        className="aspect-square bg-white rounded-2xl overflow-hidden transition-colors border border-gray-50 flex items-center justify-center shadow-sm p-1"
                      >
                        <img
                          src={src}
                          alt=""
                          className="max-w-full max-h-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-sm font-bold text-gray-400 ml-1">
                  기본 스티커
                </h3>
                <div className="grid grid-cols-4 gap-4">
                  {STICKERS.map((emoji, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        onSelectSticker(emoji);
                        onClose();
                      }}
                      className="aspect-square bg-white rounded-2xl text-4xl transition-colors border border-gray-50 flex items-center justify-center shadow-sm"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
