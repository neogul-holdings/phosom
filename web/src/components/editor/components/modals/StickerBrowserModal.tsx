import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AssetResponse } from "@/lib/api/types";
import { fetchApi } from "@/lib/api";

interface StickerBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  myStickers: string[];
  onSelectSticker: (sticker: string) => void;
  serverAssets: AssetResponse[];
  publicAssets: AssetResponse[];
  likedAssets: AssetResponse[];
}

export default function StickerBrowserModal({
  isOpen,
  onClose,
  myStickers,
  onSelectSticker,
  serverAssets,
  publicAssets,
  likedAssets,
}: StickerBrowserModalProps) {
  // "내 에셋" = 방금 만든 에셋 + 서버의 내 에셋
  const myCombinedStickers = [
    ...myStickers.map(url => ({ id: url, imageUrl: url } as any)),
    ...serverAssets
  ].filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i); // deduplicate

  const [localPublicAssets, setLocalPublicAssets] = React.useState<AssetResponse[]>(publicAssets);
  const [publicPage, setPublicPage] = React.useState(0);
  const [publicHasMore, setPublicHasMore] = React.useState(true);
  const [isFetchingPublic, setIsFetchingPublic] = React.useState(false);

  React.useEffect(() => {
    if (publicPage === 0) setLocalPublicAssets(publicAssets);
  }, [publicAssets, publicPage]);

  const observerRef = React.useRef<HTMLDivElement>(null);

  const handleObserver = React.useCallback((entries: IntersectionObserverEntry[]) => {
    const target = entries[0];
    if (target.isIntersecting && publicHasMore && !isFetchingPublic) {
      setPublicPage(prev => prev + 1);
    }
  }, [publicHasMore, isFetchingPublic]);

  React.useEffect(() => {
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    if (observerRef.current) observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [handleObserver]);

  React.useEffect(() => {
    if (publicPage === 0 || !publicHasMore || isFetchingPublic) return;

    let isMounted = true;
    const fetchMore = async () => {
      setIsFetchingPublic(true);
      try {
        const response = await fetchApi<any>(`/assets?size=30&page=${publicPage}`);
        if (!isMounted) return;

        const data = response.content || response;
        const isLast = response.last ?? true;

        if (Array.isArray(data) && data.length > 0) {
          setLocalPublicAssets(prev => {
            const newItems = data.filter((newItem: any) => !prev.some((p: any) => p.id === newItem.id));
            return [...prev, ...newItems];
          });
          setPublicHasMore(!isLast);
        } else {
          setPublicHasMore(false);
        }
      } catch (err) {
        console.error("Failed to fetch more public assets:", err);
      } finally {
        if (isMounted) setIsFetchingPublic(false);
      }
    };

    fetchMore();
    return () => { isMounted = false; };
  }, [publicPage]);

  // "전체 에셋" = 서버의 모든 에셋 중 내 에셋에 없는 것들만
  const publicFilteredStickers = localPublicAssets.filter(
    (pub) => !myCombinedStickers.some((mine) => mine.id === pub.id)
  ).filter((v, i, a) => a.findIndex(t => (t.id === v.id)) === i); // deduplicate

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
              {/* 좋아요 표시한 스티커 목록 섹션 */}
              {likedAssets && likedAssets.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-[#E55737] ml-1">
                    좋아요 스티커
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {likedAssets.map((asset, i) => (
                      <button
                        key={asset.id || `liked-${i}`}
                        onClick={() => {
                          onSelectSticker(asset.imageUrl);
                          onClose();
                        }}
                        className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-50 hover:border-cotton-pink flex items-center justify-center shadow-sm p-1 group"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.title || "asset"}
                          className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 서버에서 가져온 내 스티커 목록 */}
              {myCombinedStickers.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    내 스티커
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {myCombinedStickers.map((asset, i) => (
                      <button
                        key={asset.id || `mine-${i}`}
                        onClick={() => {
                          onSelectSticker(asset.imageUrl);
                          onClose();
                        }}
                        className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-50 hover:border-cotton-pink flex items-center justify-center shadow-sm p-1 group"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.title || "asset"}
                          className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {publicFilteredStickers.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-400 ml-1">
                    전체 스티커
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {publicFilteredStickers.map((asset, i) => (
                      <button
                        key={asset.id || `pub-${i}`}
                        onClick={() => {
                          onSelectSticker(asset.imageUrl);
                          onClose();
                        }}
                        className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-50 hover:border-cotton-pink flex items-center justify-center shadow-sm p-1 group"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.title || "asset"}
                          className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(myCombinedStickers.length === 0 && publicFilteredStickers.length === 0) && (
                <div className="py-20 text-center text-gray-400 text-sm font-medium">
                  표시할 스티커가 없습니다.
                </div>
              )}

              {publicHasMore && (
                <div ref={observerRef} className="h-10 w-full flex items-center justify-center">
                  {isFetchingPublic && (
                    <div className="w-6 h-6 border-2 border-cotton-pink border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
