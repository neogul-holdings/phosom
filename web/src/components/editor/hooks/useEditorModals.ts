import { useState } from "react";

export type StickerUploadMode = "remove-bg" | "normal";

export function useEditorModals(initialAction?: string | null) {
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showBgRemovalModal, setShowBgRemovalModal] = useState(initialAction === "sticker-upload");
  const [showPicker, setShowPicker] = useState(false);
  const [stickerUploadMode, setStickerUploadMode] = useState<StickerUploadMode>("remove-bg");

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
