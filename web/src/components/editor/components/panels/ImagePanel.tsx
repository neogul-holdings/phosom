import React from "react";
import { Canvas, FabricImage } from "fabric";
import { Image as ImageIcon, Camera } from "lucide-react";
import type { FrameType } from "../../constants";

interface ImagePanelProps {
  fabricCanvas: Canvas | null;
  frameType: FrameType;
  canvasSize: { width: number; height: number };
  onCapture?: () => void;
}

export default function ImagePanel({
  fabricCanvas,
  frameType,
  canvasSize,
  onCapture,
}: ImagePanelProps) {
  const handleGalleryUpload = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (f) => {
          const url = f.target?.result as string;
          FabricImage.fromURL(url).then((img) => {
            const isNoFrame =
              frameType.category === "none" || frameType.id.includes("none");
            if (fabricCanvas && isNoFrame) {
              // Force remove all placeholder slots when adding a custom image in no-frame mode
              const slots = fabricCanvas
                .getObjects()
                .filter(
                  (o: any) =>
                    o.name?.startsWith("slot") ||
                    (o.type === "rect" && !o.get("fill")),
                );
              fabricCanvas.remove(...slots);
            }
            img.set({
              left: canvasSize.width / 2,
              top: canvasSize.height / 2,
              scaleX: 0.5,
              scaleY: 0.5,
              originX: "center",
              originY: "center",
              name: "sticker",
            });
            fabricCanvas?.add(img);
            fabricCanvas?.setActiveObject(img);
            fabricCanvas?.renderAll();
          });
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  return (
    <div className="space-y-4">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-1">
        이미지
      </p>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={handleGalleryUpload}
          className="flex flex-col items-center justify-center gap-2 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent group active:scale-[0.98]"
        >
          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
            <ImageIcon className="text-gray-600" size={24} />
          </div>
          <span className="font-bold text-gray-800 text-sm">갤러리</span>
        </button>
        <button
          onClick={onCapture || (() => {})}
          className="flex flex-col items-center justify-center gap-2 p-5 rounded-3xl bg-gray-50 hover:bg-gray-100 transition-all border-2 border-transparent group active:scale-[0.98] disabled:opacity-50"
          disabled={!onCapture}
        >
          <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
            <Camera className="text-gray-600" size={24} />
          </div>
          <span className="font-bold text-gray-800 text-sm">촬영</span>
        </button>
      </div>
    </div>
  );
}
