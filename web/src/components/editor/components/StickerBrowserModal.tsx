import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { STICKERS } from "../constants";
import { assetsApi } from "@/lib/api/assets";
import type { AssetResponse } from "@/lib/api/types";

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
  const [serverAssets, setServerAssets] = React.useState<AssetResponse[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      fetchMyAssets();
    }
  }, [isOpen]);

  const fetchMyAssets = async () => {
    try {
      setIsLoading(true);
      const data = await assetsApi.getMyAssets();
      setServerAssets(data.content);
    } catch (error) {
      console.error("Failed to fetch assets:", error);
    } finally {
      setIsLoading(false);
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
              {/* 서버에서 가져온 내 스티커 목록 */}
              {(serverAssets.length > 0 || isLoading) && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    내 스티커 (서버)
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {isLoading ? (
                      [...Array(4)].map((_, i) => (
                        <div key={`skeleton-${i}`} className="aspect-square bg-gray-50 animate-pulse rounded-2xl" />
                      ))
                    ) : (
                      serverAssets.map((asset) => (
                        <button
                          key={asset.id}
                          onClick={() => {
                            onSelectSticker(asset.imageUrl);
                            onClose();
                          }}
                          className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-50 hover:border-cotton-pink flex items-center justify-center shadow-sm p-1 group"
                        >
                          <img
                            src={asset.imageUrl}
                            alt={asset.title}
                            className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                          />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {myStickers.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    방금 만든 스티커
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
