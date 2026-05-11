import { useState } from "react";
import { FRAME_TYPES } from "../constants";
import type { FrameType } from "../constants";

export function useFrameMetadata(initialAction: any) {
  const [frameColor, setFrameColor] = useState("#FFFFFF");
  const [bgImage, setBgImage] = useState<string | null>(null);
  const [frameType, setFrameType] = useState<FrameType>(FRAME_TYPES[0]);
  const [frameName, setFrameName] = useState("");
  const [frameDesc, setFrameDesc] = useState("");
  const [visibility, setVisibility] = useState<string | null>(null);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);

  // Registration modal state
  const [showRegistration, setShowRegistration] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(!initialAction);

  return {
    frameColor,
    setFrameColor,
    bgImage,
    setBgImage,
    frameType,
    setFrameType,
    frameName,
    setFrameName,
    frameDesc,
    setFrameDesc,
    visibility,
    setVisibility,
    categoryIds,
    setCategoryIds,
    keywords,
    setKeywords,
    showRegistration,
    setShowRegistration,
    showTypeSelector,
    setShowTypeSelector,
  };
}
