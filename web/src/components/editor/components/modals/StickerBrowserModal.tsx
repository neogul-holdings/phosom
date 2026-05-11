import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { AssetResponse } from "@/lib/api/types";
import { fetchApi } from "@/lib/api";
import { ASSET_CATEGORIES } from "@/lib/constants/categories";
import { cn } from "@/lib/utils";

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

  // --- 상태 관리 ---
  // 전체 에셋
  const [localPublicAssets, setLocalPublicAssets] = React.useState<AssetResponse[]>(publicAssets);
  const [publicPage, setPublicPage] = React.useState(0);
  const [publicHasMore, setPublicHasMore] = React.useState(true);
  const [isFetchingPublic, setIsFetchingPublic] = React.useState(false);
  const [activeCategory, setActiveCategory] = React.useState("전체");

  // 좋아요 에셋
  const [localLikedAssets, setLocalLikedAssets] = React.useState<AssetResponse[]>(likedAssets);
  const [likedPage, setLikedPage] = React.useState(0);
  const [likedHasMore, setLikedHasMore] = React.useState(true);
  const [isFetchingLiked, setIsFetchingLiked] = React.useState(false);

  // 내 에셋 (서버 저장분)
  const [localMineAssets, setLocalMineAssets] = React.useState<AssetResponse[]>(serverAssets);
  const [minePage, setMinePage] = React.useState(0);
  const [mineHasMore, setMineHasMore] = React.useState(true);
  const [isFetchingMine, setIsFetchingMine] = React.useState(false);

  // 방금 만든 로컬 에셋 (업로드 전 임시)
  const tempMyStickers = React.useMemo(() => 
    myStickers.map(url => ({ id: url, imageUrl: url, title: "New" } as AssetResponse)),
    [myStickers]
  );

  // --- 카테고리/초기 데이터 동기화 및 리셋 ---
  React.useEffect(() => {
    if (activeTab === "all") {
      setPublicPage(0);
      setPublicHasMore(true);
      if (activeCategory === "전체") {
        setLocalPublicAssets(publicAssets);
      } else {
        setLocalPublicAssets([]);
      }
    }
  }, [activeCategory, publicAssets, activeTab]);

  React.useEffect(() => {
    if (likedPage === 0) setLocalLikedAssets(likedAssets);
  }, [likedAssets, likedPage]);

  React.useEffect(() => {
    if (minePage === 0) setLocalMineAssets(serverAssets);
  }, [serverAssets, minePage]);

  // --- 무한 스크롤 관찰자 ---
  const observerRef = React.useRef<HTMLDivElement>(null);

  const handleObserver = React.useCallback((entries: IntersectionObserverEntry[]) => {
    const target = entries[0];
    if (!target.isIntersecting) return;

    if (activeTab === "all" && publicHasMore && !isFetchingPublic) {
      setPublicPage(prev => prev + 1);
    } else if (activeTab === "liked" && likedHasMore && !isFetchingLiked) {
      setLikedPage(prev => prev + 1);
    } else if (activeTab === "mine" && mineHasMore && !isFetchingMine) {
      setMinePage(prev => prev + 1);
    }
  }, [activeTab, publicHasMore, isFetchingPublic, likedHasMore, isFetchingLiked, mineHasMore, isFetchingMine]);

  React.useEffect(() => {
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    if (observerRef.current) observer.observe(observerRef.current);
    return () => observer.disconnect();
  }, [handleObserver]);

  // --- 데이터 페칭 로직 ---
  
  // 1. 전체 에셋 페칭
  React.useEffect(() => {
    // '전체' 카테고리이면서 페이지가 0인 경우에만 부모 데이터를 사용하므로 스킵
    if ((publicPage === 0 && activeCategory === "전체") || !publicHasMore || isFetchingPublic) return;

    const fetchMore = async () => {
      setIsFetchingPublic(true);
      try {
        let endpoint = "/assets";
        const qs = new URLSearchParams();
        qs.append("size", "30");
        qs.append("page", publicPage.toString());

        if (activeCategory !== "전체") {
          endpoint = "/assets/tags";
          qs.append("name", activeCategory);
        }

        const res = await fetchApi<any>(`${endpoint}?${qs.toString()}`);
        const data = res.content || [];
        setLocalPublicAssets(prev => {
          if (publicPage === 0) return data;
          const filtered = data.filter((d: any) => !prev.some(p => p.id === d.id));
          return [...prev, ...filtered];
        });
        setPublicHasMore(!res.last);
      } catch (err) {
        console.error("Fetch error:", err);
      } finally { setIsFetchingPublic(false); }
    };
    fetchMore();
  }, [publicPage, activeCategory]);

  // 2. 좋아요 에셋 페칭
  React.useEffect(() => {
    if (likedPage === 0 || !likedHasMore || isFetchingLiked) return;
    const fetchMore = async () => {
      setIsFetchingLiked(true);
      try {
        const res = await fetchApi<any>(`/users/me/likes/assets?size=30&page=${likedPage}`);
        const data = res.content || [];
        setLocalLikedAssets(prev => [...prev, ...data.filter((d: any) => !prev.some(p => p.id === d.id))]);
        setLikedHasMore(!res.last);
      } finally { setIsFetchingLiked(false); }
    };
    fetchMore();
  }, [likedPage]);

  // 3. 내 에셋 페칭
  React.useEffect(() => {
    if (minePage === 0 || !mineHasMore || isFetchingMine) return;
    const fetchMore = async () => {
      setIsFetchingMine(true);
      try {
        const res = await fetchApi<any>(`/users/me/assets?size=30&page=${minePage}`);
        const data = res.content || [];
        setLocalMineAssets(prev => [...prev, ...data.filter((d: any) => !prev.some(p => p.id === d.id))]);
        setMineHasMore(!res.last);
      } finally { setIsFetchingMine(false); }
    };
    fetchMore();
  }, [minePage]);

  // --- 렌더링 데이터 가공 ---
  const renderList = React.useMemo(() => {
    if (activeTab === "liked") return localLikedAssets;
    if (activeTab === "mine") return [...tempMyStickers, ...localMineAssets];
    return localPublicAssets;
  }, [activeTab, localLikedAssets, localMineAssets, tempMyStickers, localPublicAssets]);

  const hasMore = activeTab === "all" ? publicHasMore : activeTab === "liked" ? likedHasMore : mineHasMore;
  const isFetching = activeTab === "all" ? isFetchingPublic : activeTab === "liked" ? isFetchingLiked : isFetchingMine;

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

          {/* 탭 바 */}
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
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-cotton-pink"
                  />
                )}
              </button>
            ))}
          </div>

          {/* 카테고리 필터 (전체 탭에서만 표시) */}
          <AnimatePresence>
            {activeTab === "all" && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden bg-white border-b border-gray-50"
              >
                <div className="flex gap-2 overflow-x-auto p-4 scrollbar-hide">
                  {["전체", ...ASSET_CATEGORIES.map(c => c.name)].map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={cn(
                        "shrink-0 px-4 py-1.5 rounded-full text-xs font-bold transition-all border",
                        activeCategory === cat
                          ? "bg-cotton-pink text-white border-cotton-pink shadow-sm"
                          : "bg-white text-gray-500 border-gray-100 hover:bg-gray-50"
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
              {renderList.length > 0 ? (
                <div className="grid grid-cols-4 gap-4">
                  {renderList.map((asset, i) => (
                    <button
                      key={`${activeTab}-${asset.id}-${i}`}
                      onClick={() => {
                        onSelectSticker(asset.imageUrl);
                        onClose();
                      }}
                      className="aspect-square bg-white rounded-2xl overflow-hidden transition-all border border-gray-100 hover:border-cotton-pink hover:shadow-md flex items-center justify-center p-1 group"
                    >
                      <img
                        src={asset.imageUrl}
                        alt={asset.title || "sticker"}
                        className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform"
                      />
                    </button>
                  ))}
                </div>
              ) : !isFetching && (
                <div className="py-20 text-center text-gray-300 text-sm font-medium">
                  스티커가 없습니다.
                </div>
              )}

              {/* 로딩 및 무한 스크롤 관찰 포인트 */}
              {hasMore && (
                <div ref={observerRef} className="h-20 w-full flex items-center justify-center">
                  {isFetching && (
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
