import React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Camera, Type, Sticker, Pencil, Palette,
  ArrowUp, ArrowDown, Copy, Trash2, X,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlignMode } from "../hooks/useObjectAlignment";

interface EditorToolbarProps {
  activeTab: string | null;
  onTabChange: (tabId: string) => void;
  selectedObject: any;
  isMinimized: boolean;
  onUpdateOrder: (direction: "up" | "down") => void;
  onClone: () => void;
  onDelete: () => void;
  onDeselect: () => void;
  onAlign: (mode: AlignMode) => void;
}

export default function EditorToolbar({
  activeTab,
  onTabChange,
  selectedObject,
  isMinimized,
  onUpdateOrder,
  onClone,
  onDelete,
  onDeselect,
  onAlign,
}: EditorToolbarProps) {
  const alignButtons: { mode: AlignMode; icon: React.ReactNode; title: string }[] = [
    { mode: "left", icon: <AlignStartVertical size={16} />, title: "좌측 정렬" },
    { mode: "centerH", icon: <AlignCenterVertical size={16} />, title: "가로 가운데" },
    { mode: "right", icon: <AlignEndVertical size={16} />, title: "우측 정렬" },
    { mode: "top", icon: <AlignStartHorizontal size={16} />, title: "상단 정렬" },
    { mode: "middle", icon: <AlignCenterHorizontal size={16} />, title: "세로 가운데" },
    { mode: "bottom", icon: <AlignEndHorizontal size={16} />, title: "하단 정렬" },
  ];
  const tabs = [
    { id: "camera", label: "슬롯", icon: <Camera size={22} /> },
    { id: "text", label: "텍스트", icon: <Type size={22} /> },
    { id: "sticker", label: "스티커", icon: <Sticker size={22} /> },
    { id: "draw", label: "그리기", icon: <Pencil size={22} /> },
    { id: "background", label: "배경", icon: <Palette size={22} /> },
  ];

  const showObjectToolbar =
    selectedObject && activeTab !== "draw" && (!activeTab || isMinimized);

  return (
    <div className="flex flex-col">
      {/* 정렬 전용 좌측 세로 플로팅 바 — 화면 수직 중앙, 좌측 가장자리 */}
      <AnimatePresence>
        {showObjectToolbar && (
          <motion.div
            initial={{ x: -40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -40, opacity: 0 }}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-[50] flex flex-col gap-1 p-1.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-white/50"
          >
            {alignButtons.map(({ mode, icon, title }) => (
              <button
                key={mode}
                onClick={() => onAlign(mode)}
                className="p-1.5 hover:bg-gray-50 rounded-lg transition-colors text-gray-400 hover:text-gray-600"
                title={title}
              >
                {icon}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 객체 제어 툴바 (메인 — 중앙) */}
      <AnimatePresence>
        {showObjectToolbar && (
          <motion.div
            initial={{ y: 40, opacity: 0, x: "-50%" }}
            animate={{ y: 0, opacity: 1, x: "-50%" }}
            exit={{ y: 40, opacity: 0, x: "-50%" }}
            className="absolute bottom-[104px] left-1/2 z-[50] flex items-center gap-4 px-5 py-3 bg-white/95 backdrop-blur-md rounded-full shadow-2xl border border-white/50 w-max flex-nowrap"
          >
            <div className="flex items-center gap-1.5 pr-3 border-r border-gray-100 flex-shrink-0">
              <button
                onClick={() => onUpdateOrder("up")}
                className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                title="맨 앞으로"
              >
                <ArrowUp size={18} />
              </button>
              <button
                onClick={() => onUpdateOrder("down")}
                className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                title="맨 뒤로"
              >
                <ArrowDown size={18} />
              </button>
            </div>

            <button
              onClick={onClone}
              className="flex items-center gap-1.5 px-3 py-1 hover:bg-gray-50 rounded-full transition-colors group flex-shrink-0"
            >
              <Copy size={16} className="text-gray-400 group-hover:text-gray-600" />
              <span className="text-xs font-bold text-gray-500 whitespace-nowrap">복제</span>
            </button>

            <button
              onClick={onDelete}
              className="flex items-center gap-1.5 px-3 py-1 bg-red-50 hover:bg-red-100 rounded-full transition-colors group flex-shrink-0"
            >
              <Trash2 size={16} className="text-red-400 group-hover:text-red-500" />
              <span className="text-xs font-bold text-red-500 whitespace-nowrap">삭제</span>
            </button>

            <div className="pl-1 border-l border-gray-100 flex-shrink-0">
              <button
                onClick={onDeselect}
                className="p-2 hover:bg-gray-50 rounded-full transition-colors text-gray-300 hover:text-gray-500"
                title="선택 해제"
              >
                <X size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 하단 내비게이션 바 */}
      <nav className="bg-white/90 backdrop-blur-md border-t border-gray-100 z-40 px-6 py-4 safe-area-bottom flex items-center justify-between shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "flex flex-col items-center gap-1.5 transition-all relative px-3 py-1",
              activeTab === tab.id ? "text-[#E55737]" : "text-gray-400"
            )}
          >
            <div className={cn("transition-transform", activeTab === tab.id ? "scale-110" : "scale-100")}>
              {tab.icon}
            </div>
            <span className="font-black text-[11px]">{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
