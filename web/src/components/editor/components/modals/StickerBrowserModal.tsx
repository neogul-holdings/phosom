import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AssetResponse } from "@/lib/api/types";
import { fetchApi } from "@/lib/api";
import { assetsApi } from "@/lib/api/assets";
import { ASSET_CATEGORIES } from "@/lib/constants/categories";
import { cn } from "@/lib/utils";
import { usePagedInfiniteQuery } from "@/hooks/common/usePagedInfiniteQuery";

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
  const [activeTab, setActiveTab] = React.useState<"all" | "liked" | "mine">("all");
  const [activeCategory, setActiveCategory] = React.useState("전체");

  // --- 1. 전체 에셋 쿼리 ---
  const allQuery = usePagedInfiniteQuery<AssetResponse>({
    queryKey: ["assets", "public", activeCategory],
    queryFn: ({ page, size }) => {
      let endpoint = "/assets";
      const qs = new URLSearchParams({ page: page.toString(), size: size.toString() });
      if (activeCategory !== "전체") {
        endpoint = "/assets/tags";
        qs.append("name", activeCategory);
      }
      return fetchApi(`${endpoint}?${qs.toString()}`);
    },
    size: 30,
    enabled: isOpen && activeTab === "all",
  });

  // --- 2. 좋아요 에셋 쿼리 ---
  const likedQuery = usePagedInfiniteQuery<AssetResponse>({
    queryKey: ["assets", "liked"],
    queryFn: ({ page, size }) => assetsApi.getLikedAssets({ page, size }),
    size: 30,
    enabled: isOpen && activeTab === "liked",
  });

  // --- 3. 내 에셋 쿼리 ---
  const mineQuery = usePagedInfiniteQuery<AssetResponse>({
    queryKey: ["assets", "mine"],
    queryFn: ({ page, size }) => assetsApi.getMyAssets({ page, size }),
    size: 30,
    enabled: isOpen && activeTab === "mine",
  });

  // 방금 만든 로컬 에셋 (업로드 전 임시)
  const tempMyStickers = React.useMemo(() => 
    myStickers.map(url => ({ id: url, imageUrl: url, title: "New" } as AssetResponse)),
    [myStickers]
  );

  // --- 무한 스크롤 관찰자 ---
  const observerRef = React.useRef<HTMLDivElement>(null);
  const currentQuery = activeTab === "all" ? allQuery : activeTab === "liked" ? likedQuery : mineQuery;

  React.useEffect(() => {
    if (!observerRef.current || !currentQuery.hasNextPage || currentQuery.isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          currentQuery.fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [currentQuery.hasNextPage, currentQuery.isFetchingNextPage, activeTab, activeCategory]);

  // --- 렌더링 데이터 가공 ---
  const items = React.useMemo(() => {
    const list = currentQuery.items || [];
    // '내 스티커' 탭에서는 로컬 임시 스티커를 앞에 추가
    if (activeTab === "mine") {
      return [...tempMyStickers, ...list].filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
    }
    return list;
  }, [currentQuery.items, activeTab, tempMyStickers]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="absolute inset-0 z-[110] flex flex-col bg-white font-jua"
        >
          <header className="h-16 px-6 flex items-center justify-between border-b border-gray-100 bg-white">
            <h2 className="text-lg font-bold text-raccoon-dark">스티커 탐색</h2>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
              <X size={24} />
            </button>
          </header>

          <div className="flex px-6 bg-white border-b border-gray-50">
            {[
              { id: "all", label: "전체" },
              { id: "liked", label: "좋아요" },
              { id: "mine", label: "내 스티커" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-4 text-sm font-bold transition-all relative ${
                  activeTab === tab.id ? "text-cotton-pink" : "text-gray-400"
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-cotton-pink" />
                )}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "all" && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden bg-white border-b border-gray-50"
              >
                <div className="flex gap-2 overflow-x-auto p-4 scrollbar-hide">
                  {["전체", ...ASSET_CATEGORIES.map(c => c.name)].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        "shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-all border",
                        activeCategory === cat ? "bg-cotton-pink text-white border-cotton-pink shadow-sm" : "bg-white text-gray-500 border-gray-100 hover:bg-gray-50"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <ScrollArea className="flex-1 p-6">
            <div className="pb-32">
              {items.length > 0 ? (
                <div className="grid grid-cols-4 gap-4">
                  {items.map((asset, i) => (
                    <button
                      key={`${activeTab}-${asset.id}-${i}`}
                      onClick={() => {
                        onSelectSticker(asset.imageUrl);
                        onClose();
                      }}
                      className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-100 hover:border-cotton-pink hover:shadow-md flex items-center justify-center p-1 group"
                    >
                      <img
                        src={asset.imageUrl} alt={asset.title || "sticker"}
                        className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                      />
                    </button>
                  ))}
                </div>
              ) : !currentQuery.isLoading && (
                <div className="py-20 text-center text-gray-300 text-sm font-medium">스티커가 없습니다.</div>
              )}

              {currentQuery.hasNextPage && (
                <div ref={observerRef} className="h-20 w-full flex items-center justify-center">
                  {currentQuery.isFetchingNextPage && (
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
