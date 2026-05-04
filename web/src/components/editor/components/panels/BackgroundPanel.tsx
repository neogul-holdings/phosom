import React, { useRef } from "react";
import { Image as ImageIcon, Plus } from "lucide-react";
import { FRAME_COLORS } from "../../constants";
import { cn } from "@/lib/utils";

interface BackgroundPanelProps {
  bgImage: string | null;
  setBgImage: (url: string | null) => void;
  frameColor: string;
  setFrameColor: (color: string) => void;
}

export default function BackgroundPanel({
  bgImage,
  setBgImage,
  frameColor,
  setFrameColor,
}: BackgroundPanelProps) {
  const bgImageInputRef = useRef<HTMLInputElement>(null);

  const handleBgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setBgImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  return (
    <div className="space-y-4">
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleBgImageUpload}
      />
      <div>
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3">
          배경 이미지
        </p>
        {bgImage ? (
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100 shadow-sm">
              <img
                src={bgImage}
                className="w-full h-full object-cover"
                alt="background"
              />
            </div>
            <div className="flex-1 flex gap-2">
              <button
                onClick={() => bgImageInputRef.current?.click()}
                className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
              >
                변경
              </button>
              <button
                onClick={() => setBgImage(null)}
                className="flex-1 py-2 rounded-xl border border-red-100 text-xs font-bold text-red-400"
              >
                제거
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => bgImageInputRef.current?.click()}
            className="w-full py-3 rounded-xl border-2 border-dashed border-gray-200 text-sm font-bold text-gray-400 flex items-center justify-center gap-2"
          >
            <ImageIcon size={16} />
            이미지로 배경 설정
          </button>
        )}
      </div>
      <div>
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-3">
          배경 색상
        </p>
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
          {FRAME_COLORS.map((item) => (
            <button
              key={item.color}
              onClick={() => setFrameColor(item.color)}
              className={cn(
                "w-12 h-12 rounded-full border-4 transition-all flex-shrink-0",
                frameColor === item.color
                  ? "border-gray-800 scale-110 shadow-lg"
                  : "border-white shadow-sm",
              )}
              style={{ backgroundColor: item.color }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
