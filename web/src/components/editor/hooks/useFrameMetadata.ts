import { useState, useEffect } from "react";
import { FRAME_TYPES } from "../constants";
import type { FrameType } from "../constants";
import { FRAME_CATEGORIES } from "@/lib/constants/categories";
import { parseFrameType } from "@/utils/frameUtils";

export function useFrameMetadata(initialAction: any, editingFrameData?: any) {
  const [frameColor, setFrameColor] = useState(() => {
    if (editingFrameData?.recipeJson) {
      try {
        const recipe = JSON.parse(editingFrameData.recipeJson);
        return recipe.canvasBackground || editingFrameData.backgroundColor || "#FFFFFF";
      } catch {
        return editingFrameData.backgroundColor || "#FFFFFF";
      }
    }
    return editingFrameData?.backgroundColor || "#FFFFFF";
  });
  const [bgImage, setBgImage] = useState<string | null>(editingFrameData?.backgroundImage || null);
  
  // 수정 모드: recipeJson에서 type 메타를 파생. 신규 모드: 기본값.
  const initialType: FrameType = editingFrameData
    ? (parseFrameType(editingFrameData) as FrameType)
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
        const found = FRAME_CATEGORIES.find(c => c.name === name);
        return found ? found.id : null;
      })
      .filter((id: any) => id !== null);
  });
  const [keywords, setKeywords] = useState<string[]>([]);

  // [추가] 데이터가 외부에서 바뀔 경우(다른 프레임 클릭 등) 상태를 강제로 동기화
  useEffect(() => {
    if (editingFrameData) {
      let resolvedColor = editingFrameData.backgroundColor || "#FFFFFF";
      if (editingFrameData.recipeJson) {
        try {
          const recipe = JSON.parse(editingFrameData.recipeJson);
          if (recipe.canvasBackground) resolvedColor = recipe.canvasBackground;
        } catch (e) {}
      }
      setFrameColor(resolvedColor);
      setBgImage(editingFrameData.backgroundImage || null);
      setFrameName(editingFrameData.title || "");
      setFrameDesc(editingFrameData.description || "");
      setVisibility(editingFrameData.isPublic || null);
      
      if (editingFrameData.type) {
        const typeObj = typeof editingFrameData.type === 'string' 
          ? JSON.parse(editingFrameData.type) 
          : editingFrameData.type;
        setFrameType(typeObj);
      }

      if (editingFrameData.categories) {
        const ids = editingFrameData.categories
          .map((name: string) => {
            const found = FRAME_CATEGORIES.find(c => c.name === name);
            return found ? found.id : null;
          })
          .filter((id: any) => id !== null);
        setCategoryIds(ids);
      }
    }
  }, [editingFrameData]);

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
