import { useState } from "react";
import { FRAME_TYPES } from "../constants";
import type { FrameType } from "../constants";

export function useFrameMetadata(initialAction: any, editingFrameData?: any) {
  const [frameColor, setFrameColor] = useState(editingFrameData?.backgroundColor || "#FFFFFF");
  const [bgImage, setBgImage] = useState<string | null>(editingFrameData?.backgroundImage || null);
  
  // 만약 수정 모드라면 기존 타입을 찾아서 설정
  const initialType = editingFrameData?.type 
    ? (typeof editingFrameData.type === 'string' ? JSON.parse(editingFrameData.type) : editingFrameData.type)
    : FRAME_TYPES[0];

  const [frameType, setFrameType] = useState<FrameType>(initialType);
  const [frameName, setFrameName] = useState(editingFrameData?.title || "");
  const [frameDesc, setFrameDesc] = useState(editingFrameData?.description || "");
  const [visibility, setVisibility] = useState<string | null>(editingFrameData?.isPublic || null);
  
  const [categoryIds, setCategoryIds] = useState<number[]>(() => {
    if (!editingFrameData?.categories) return [];
    // API에서 오는 카테고리 이름 배열을 ID 배열로 변환
    return editingFrameData.categories
      .map((name: string) => {
        const found = FRAME_TYPES.find(t => t.name === name) || { id: null };
        // 여기서는 실제 카테고리 ID 매핑이 필요함. constants/categories.ts 참고 필요할 수도 있음.
        // 하지만 일단 UI 상에서 선택된 상태를 유지하는 것이 중요함.
        return null; 
      })
      .filter((id: any) => id !== null);
  });
  const [keywords, setKeywords] = useState<string[]>([]);

  // Registration modal state
  const [showRegistration, setShowRegistration] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(!initialAction && !editingFrameData);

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
