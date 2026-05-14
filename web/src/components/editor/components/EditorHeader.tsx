import React from "react";
import { X, Undo, Redo, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditorHeaderProps {
  onBack: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onSave: () => void;
  onHelp?: () => void;
  showHelpButton?: boolean;
  deviceOrientation: "portrait" | "landscape";
}

export default function EditorHeader({
  onBack,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onSave,
  onHelp,
  showHelpButton = false,
  deviceOrientation,
}: EditorHeaderProps) {
  return (
    <header
      className={cn(
        "flex items-center justify-between z-40 shrink-0 transition-all",
        deviceOrientation === "landscape"
          ? "absolute top-6 left-6 right-6 pointer-events-none p-0"
          : "h-16 px-4"
      )}
    >
      <div className="flex items-center gap-2 pointer-events-auto">
        <button
          onClick={onBack}
          className={cn(
            "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform",
            deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10"
          )}
        >
          <X
            size={deviceOrientation === "landscape" ? 24 : 20}
            className="text-gray-900"
            strokeWidth={2.5}
          />
        </button>
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={cn(
            "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30",
            deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10"
          )}
        >
          <Undo
            size={deviceOrientation === "landscape" ? 22 : 18}
            className="text-gray-900"
            strokeWidth={2.5}
          />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={cn(
            "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-30",
            deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10"
          )}
        >
          <Redo
            size={deviceOrientation === "landscape" ? 22 : 18}
            className="text-gray-900"
            strokeWidth={2.5}
          />
        </button>
        {showHelpButton && onHelp && (
          <button
            onClick={onHelp}
            aria-label="사용법 보기"
            className={cn(
              "rounded-full bg-white flex items-center justify-center shadow-lg active:scale-95 transition-transform",
              deviceOrientation === "landscape" ? "w-12 h-12" : "w-10 h-10"
            )}
          >
            <HelpCircle
              size={deviceOrientation === "landscape" ? 22 : 18}
              className="text-gray-900"
              strokeWidth={2.5}
            />
          </button>
        )}
      </div>
      <button
        onClick={onSave}
        className={cn(
          "bg-[#2B2621] text-white rounded-full font-black shadow-lg active:scale-95 transition-transform pointer-events-auto shrink-0",
          deviceOrientation === "landscape" ? "hidden" : "px-6 py-2 text-sm"
        )}
      >
        저장
      </button>
    </header>
  );
}
