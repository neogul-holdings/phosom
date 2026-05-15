import { useState, useEffect } from "react";
import { FRAME_TYPES } from "../constants";
import type { FrameType } from "../constants";
import { findFrameCategoryByName } from "@/lib/constants/categories";
import { parseFrameType } from "@/utils/frameUtils";

/** API `PublicStatus` / 기타 → FrameRegistrationModal 의 `public` | `link` | `private` */
function serverPublicToModalVisibility(
  isPublic: string | null | undefined,
): string | null {
  if (isPublic == null || isPublic === "") return null;
  const s = String(isPublic).trim();
  const upper = s.toUpperCase();
  if (upper === "PUBLIC") return "public";
  if (upper === "LINK_ONLY") return "link";
  if (upper === "PRIVATE") return "private";
  const lower = s.toLowerCase();
  if (lower === "public" || lower === "link" || lower === "private") return lower;
  return null;
}

function deriveFrameCategoryIds(data: any | undefined): number[] {
  if (!data) return [];
  const rawIds = data.categoryIds;
  if (Array.isArray(rawIds) && rawIds.length > 0 && typeof rawIds[0] === "number") {
    return rawIds.filter((id: unknown): id is number => typeof id === "number");
  }
  const cats = data.categories;
  if (!Array.isArray(cats) || cats.length === 0) return [];
  if (typeof cats[0] === "number") {
    return cats.filter((id: unknown): id is number => typeof id === "number");
  }
  return cats
    .map((name: string) => findFrameCategoryByName(name)?.id)
    .filter((id: number | undefined): id is number => id != null);
}

/** 가져오기(remix) 시 설명란에 넣는 기본 출처 문구 */
export function buildRemixSourceAttribution(data: any | null | undefined): string {
  if (!data) return "";
  const titleRaw = (data.title ?? data.name ?? "프레임") as string;
  const title = String(titleRaw).trim() || "프레임";
  const nickRaw =
    data.creator?.nickname ??
    (typeof data.creatorNickname === "string" ? data.creatorNickname : "") ??
    "";
  let nick = String(nickRaw).trim();
  if (nick.startsWith("@")) nick = nick.slice(1);
  if (!nick) nick = "크리에이터";
  return `@${nick}님의 「${title}」에서 가져온 프레임입니다.`;
}

function isRemixFrameData(data: any | null | undefined): boolean {
  return data != null && data.id == null;
}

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
  const [frameName, setFrameName] = useState(
    () => editingFrameData?.title ?? editingFrameData?.name ?? "",
  );
  const [frameDesc, setFrameDesc] = useState(() => {
    if (!editingFrameData) return "";
    return editingFrameData?.description ?? "";
  });
  const [remixAttributionLine, setRemixAttributionLine] = useState<string | null>(() => {
    if (!isRemixFrameData(editingFrameData)) return null;
    const line = buildRemixSourceAttribution(editingFrameData);
    return line.trim() ? line : null;
  });
  const [visibility, setVisibility] = useState<string | null>(() =>
    serverPublicToModalVisibility(editingFrameData?.isPublic),
  );

  const [categoryIds, setCategoryIds] = useState<number[]>(() =>
    deriveFrameCategoryIds(editingFrameData),
  );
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
      setFrameName(editingFrameData.title ?? editingFrameData.name ?? "");
      if (isRemixFrameData(editingFrameData)) {
        setFrameDesc(editingFrameData.description ?? "");
        const line = buildRemixSourceAttribution(editingFrameData);
        setRemixAttributionLine(line.trim() ? line : null);
      } else {
        setRemixAttributionLine(null);
        setFrameDesc(editingFrameData.description ?? "");
      }
      setVisibility(serverPublicToModalVisibility(editingFrameData.isPublic));

      if (editingFrameData.type) {
        const typeObj = typeof editingFrameData.type === 'string' 
          ? JSON.parse(editingFrameData.type) 
          : editingFrameData.type;
        setFrameType(typeObj);
      }

      setCategoryIds(deriveFrameCategoryIds(editingFrameData));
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
    remixAttributionLine,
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
