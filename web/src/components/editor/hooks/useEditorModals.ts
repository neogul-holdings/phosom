import { useState } from "react";

import type { EditorInitialAction } from "@/lib/editor/editorInitialAction";

export type StickerUploadMode = "remove-bg" | "normal";

export function useEditorModals(initialAction?: EditorInitialAction) {
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showBgRemovalModal, setShowBgRemovalModal] = useState(!!initialAction && initialAction.startsWith("sticker-upload"));
  const [showPicker, setShowPicker] = useState(false);
  
  // initialAction이 "sticker-upload:normal" 형식이면 "normal"로 설정
  const initialMode: StickerUploadMode = initialAction?.endsWith(":normal") ? "normal" : "remove-bg";
  const [stickerUploadMode, setStickerUploadMode] = useState<StickerUploadMode>(initialMode);

  return {
    showStickerModal,
    setShowStickerModal,
    showBgRemovalModal,
    setShowBgRemovalModal,
    showPicker,
    setShowPicker,
    stickerUploadMode,
    setStickerUploadMode,
  };
}
