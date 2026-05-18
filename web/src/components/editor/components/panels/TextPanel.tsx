import React, { useState, useEffect, useRef } from "react";
import { ArrowUp, ArrowDown, Trash2, Bold, Italic, Palette, ChevronDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Canvas } from "fabric";
import { cn } from "@/lib/utils";
import { FRAME_COLORS } from "../../constants/frameColors";

import type { TextCreationStyle } from "../../hooks/useCanvasObjects";

interface TextPanelProps {
  fabricCanvas: Canvas | null;
  selectedObject: any | null;
  fontSize: number;
  setFontSize: (size: number) => void;
  onAddText: () => void;
  syncTextCreationDefaults?: (patch: TextCreationStyle) => void;
  updateOrder: (direction: "up" | "down") => void;
  deleteSelected: () => void;
  updateTextProperty: (property: string, value: any) => void;
  onOpenColorPicker: (initialColor: string, onChange: (c: string) => void) => void;
}

// 모두 Google Fonts에서 로드되는 상업적 이용 가능 무료 폰트(globals.css의 @import 참고).
const FONT_FAMILIES: { value: string; label: string; sample?: string }[] = [
  { value: "Pretendard", label: "프리텐다드" },
  { value: '"Noto Sans KR", sans-serif', label: "본고딕" },
  { value: '"Noto Serif KR", serif', label: "본명조" },
  { value: '"Nanum Gothic", sans-serif', label: "나눔고딕" },
  { value: '"Nanum Myeongjo", serif', label: "나눔명조" },
  { value: '"Gothic A1", sans-serif', label: "Gothic A1" },
  { value: '"Gowun Dodum", sans-serif', label: "고운돋움" },
  { value: '"Gowun Batang", serif', label: "고운바탕" },
  { value: '"Black Han Sans", sans-serif', label: "검은고딕" },
  { value: '"Do Hyeon", sans-serif', label: "도현" },
  { value: '"Jua", sans-serif', label: "주아" },
  { value: '"Sunflower", sans-serif', label: "Sunflower" },
  { value: '"Stylish", sans-serif', label: "Stylish" },
  { value: '"Nanum Pen Script", cursive', label: "나눔펜글씨" },
  { value: '"Nanum Brush Script", cursive', label: "나눔붓글씨" },
  { value: '"Gaegu", cursive', label: "개구쟁이" },
  { value: '"Gamja Flower", cursive', label: "감자꽃" },
  { value: '"Hi Melody", cursive', label: "하이멜로디" },
  { value: '"Cute Font", cursive', label: "큐트체" },
  { value: '"Single Day", cursive', label: "Single Day" },
  { value: '"East Sea Dokdo", cursive', label: "동해독도" },
];

export default function TextPanel({
  fabricCanvas,
  selectedObject,
  fontSize,
  setFontSize,
  onAddText,
  syncTextCreationDefaults,
  updateOrder,
  deleteSelected,
  updateTextProperty,
  onOpenColorPicker,
}: TextPanelProps) {
  const [currentColor, setCurrentColor] = useState("#000000");
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [currentFont, setCurrentFont] = useState<string>("Pretendard");
  const [strokeColor, setStrokeColor] = useState("#000000");
  const [strokeWidth, setStrokeWidth] = useState(0);
  const [textBgColor, setTextBgColor] = useState("transparent");
  const [isFontDropdownOpen, setIsFontDropdownOpen] = useState(false);
  const fontDropdownRef = useRef<HTMLDivElement>(null);

  // 패널에서 고른 스타일을 "새 텍스트 추가" / 단축키에 반영
  useEffect(() => {
    if (!syncTextCreationDefaults) return;
    syncTextCreationDefaults({
      fontFamily: currentFont,
      fontWeight: isBold ? "bold" : "normal",
      fontStyle: isItalic ? "italic" : "normal",
      fill: currentColor,
      stroke: strokeWidth > 0 ? strokeColor : undefined,
      strokeWidth,
      fontSize,
    });
  }, [
    syncTextCreationDefaults,
    currentFont,
    isBold,
    isItalic,
    currentColor,
    strokeColor,
    strokeWidth,
    fontSize,
  ]);

  // 드롭다운 바깥 클릭 시 닫기
  useEffect(() => {
    if (!isFontDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (fontDropdownRef.current && !fontDropdownRef.current.contains(e.target as Node)) {
        setIsFontDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isFontDropdownOpen]);

  const currentFontDef = FONT_FAMILIES.find(f => f.value === currentFont);

  // Sync UI with selected object
  useEffect(() => {
    if (selectedObject && (selectedObject.type === "i-text" || selectedObject.type === "text")) {
      setCurrentColor(selectedObject.fill as string || "#000000");
      setIsBold(selectedObject.fontWeight === "bold" || selectedObject.fontWeight === "900" || selectedObject.fontWeight === 700 || selectedObject.fontWeight === 900);
      setIsItalic(selectedObject.fontStyle === "italic");
      setCurrentFont(selectedObject.fontFamily || "Pretendard");
      setStrokeColor((selectedObject.stroke as string) || "#000000");
      setStrokeWidth(selectedObject.strokeWidth || 0);
      setTextBgColor((selectedObject.textBackgroundColor as string) || "transparent");

      // Also sync font size if it's a text object
      if (selectedObject.fontSize) {
        setFontSize(selectedObject.fontSize);
      }
    }
  }, [selectedObject, setFontSize]);

  const handleColorChange = (color: string) => {
    setCurrentColor(color);
    updateTextProperty("fill", color);
  };

  const handleBoldToggle = () => {
    const nextBold = !isBold;
    setIsBold(nextBold);
    updateTextProperty("fontWeight", nextBold ? "bold" : "normal");
  };

  const handleItalicToggle = () => {
    const next = !isItalic;
    setIsItalic(next);
    updateTextProperty("fontStyle", next ? "italic" : "normal");
  };

  // document.fonts.load는 fallback 리스트를 모르므로 첫번째 따옴표 이름만 추출.
  const extractPrimaryFont = (spec: string): string => {
    const quoted = spec.match(/^"([^"]+)"/);
    if (quoted) return quoted[1];
    return spec.split(",")[0].trim();
  };

  const handleFontChange = async (font: string) => {
    setCurrentFont(font);
    const primary = extractPrimaryFont(font);
    try {
      await Promise.all([
        document.fonts.load(`16px "${primary}"`),
        document.fonts.load(`bold 16px "${primary}"`),
      ]);
    } catch (err) {
      console.warn("Font load failed:", primary, err);
    }
    updateTextProperty("fontFamily", font);
    // fabric 글리프 캐시 무효화
    const active = fabricCanvas?.getActiveObject();
    if (active) {
      (active as { set: (key: string, value: unknown) => void }).set("dirty", true);
    }
    fabricCanvas?.requestRenderAll();
  };

  // 마운트 시 모든 폰트 프리로드
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    FONT_FAMILIES.forEach(({ value }) => {
      const primary = value.match(/^"([^"]+)"/)?.[1] ?? value.split(",")[0].trim();
      document.fonts.load(`16px "${primary}"`).catch(() => { });
      document.fonts.load(`bold 16px "${primary}"`).catch(() => { });
    });
  }, []);

  const handleStrokeWidthChange = (width: number) => {
    setStrokeWidth(width);
    updateTextProperty("strokeWidth", width);
    // 처음 윤곽선 켤 때 stroke 색이 비어있으면 기본값 주입
    if (width > 0 && !selectedObject?.stroke) {
      updateTextProperty("stroke", strokeColor);
    }
  };

  const handleStrokeColorChange = (color: string) => {
    setStrokeColor(color);
    updateTextProperty("stroke", color);
    // 색만 골라도 윤곽선이 보이도록 너비 0이면 최소 두께로 올림
    if (strokeWidth === 0) {
      handleStrokeWidthChange(2);
    }
  };

  const handleTextBgColorChange = (color: string) => {
    setTextBgColor(color);
    updateTextProperty("textBackgroundColor", color === "transparent" ? null : color);
  };

  const isTextSelected = selectedObject && (selectedObject.type === "i-text" || selectedObject.type === "text");

  return (
    <div className="space-y-6">
      {/*
        [0] 새 텍스트 추가 — 빠르게 접근할 수 있도록 패널 맨 위에 배치.
      */}
      <Button
        onClick={onAddText}
        className="w-full h-14 bg-[#2B2621] text-white rounded-2xl font-black text-sm shadow-lg active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
      >
        <Palette size={16} />
        새 텍스트 추가
      </Button>

      {/*
        [1] 레이어 순서 및 삭제 도구
        사용자가 선택한 텍스트의 겹침 순서를 변경하거나 삭제할 수 있는 기능입니다.
      */}
      {isTextSelected && (
        <div className="grid grid-cols-3 gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <button
            onClick={() => updateOrder("up")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
            title="앞으로 가져오기"
          >
            <ArrowUp size={14} />
            앞으로
          </button>
          <button
            onClick={() => updateOrder("down")}
            className="h-10 rounded-xl bg-gray-50 hover:bg-gray-100 flex items-center justify-center gap-2 text-[10px] font-black text-gray-600 transition-all border border-gray-100 active:scale-95"
            title="뒤로 보내기"
          >
            <ArrowDown size={14} />
            뒤로
          </button>
          <button
            onClick={deleteSelected}
            className="h-10 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center gap-2 text-[10px] font-black text-red-600 transition-all border border-red-100 active:scale-95"
            title="삭제하기"
          >
            <Trash2 size={14} />
            삭제
          </button>
        </div>
      )}

      {/* [2] 폰트 선택 — 앞으로/뒤로/삭제 바로 아래에 배치 (각 항목 자기 폰트로 미리보기) */}
      <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        <span className="text-[10px] font-black text-gray-500">폰트</span>
        <div className="relative" ref={fontDropdownRef}>
          <button
            type="button"
            onClick={() => setIsFontDropdownOpen(prev => !prev)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-gray-200 shadow-sm hover:border-gray-300 transition-all active:scale-[0.99]"
          >
            <span
              className="text-[13px] font-bold text-gray-800 truncate"
              style={{ fontFamily: currentFont }}
            >
              {currentFontDef?.label ?? "기본"}
            </span>
            <ChevronDown
              size={16}
              className={cn(
                "text-gray-400 transition-transform shrink-0 ml-2",
                isFontDropdownOpen && "rotate-180"
              )}
            />
          </button>
          {isFontDropdownOpen && (
            <div className="absolute z-50 left-0 right-0 mt-2 max-h-[280px] overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl scrollbar-hide">
              {FONT_FAMILIES.map(({ value, label }) => {
                const selected = currentFont === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      handleFontChange(value);
                      setIsFontDropdownOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-4 py-3 text-left transition-colors text-[13px]",
                      selected
                        ? "bg-[#2B2621]/5 text-[#2B2621]"
                        : "text-gray-700 hover:bg-gray-50"
                    )}
                    style={{ fontFamily: value }}
                  >
                    <span className="truncate">{label}</span>
                    {selected && <Check size={14} className="text-[#2B2621] shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* [3] 글꼴 스타일(굵게/기울임) + 크기 */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl">
          <span className="text-[10px] font-black text-gray-500">스타일</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleBoldToggle}
              className={cn(
                "p-1.5 rounded-lg transition-all",
                isBold ? "bg-[#2B2621] text-white" : "bg-white text-gray-400 border border-gray-200 shadow-sm"
              )}
              title="굵게"
            >
              <Bold size={14} />
            </button>
            <button
              onClick={handleItalicToggle}
              className={cn(
                "p-1.5 rounded-lg transition-all",
                isItalic ? "bg-[#2B2621] text-white" : "bg-white text-gray-400 border border-gray-200 shadow-sm"
              )}
              title="기울임"
            >
              <Italic size={14} />
            </button>
          </div>
        </div>

        <div className="flex-[1.5] flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl">
          <span className="text-[10px] font-black text-gray-500">크기</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const newSize = Math.max(12, fontSize - 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center text-xs font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              -
            </button>
            <span className="w-6 text-center text-[10px] font-black text-gray-800 tabular-nums">
              {fontSize}
            </span>
            <button
              onClick={() => {
                const newSize = Math.min(200, fontSize + 4);
                setFontSize(newSize);
                if (isTextSelected) updateTextProperty("fontSize", newSize);
              }}
              className="w-6 h-6 rounded-full bg-white shadow-sm flex items-center justify-center text-xs font-bold border border-gray-100 active:scale-90 transition-transform"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* [4] 색상 — 글자색과 윤곽선색을 한 박스로 묶어 함께 편집 */}
      <div className="space-y-4 bg-gray-50 p-4 rounded-2xl border border-gray-100">
        {/* 글자색 서브섹션 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-gray-500">글자 색</span>
              <div
                className="w-3 h-3 rounded-full border border-gray-200 shadow-sm"
                style={{ backgroundColor: currentColor }}
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenColorPicker(currentColor, handleColorChange)}
              className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors active:scale-95"
              title="커스텀 색상 선택"
            >
              <Palette size={12} className="text-gray-600" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {FRAME_COLORS.map((item) => (
              <button
                key={item.color}
                type="button"
                onClick={() => handleColorChange(item.color)}
                className={cn(
                  "w-6 h-6 rounded-full border transition-all active:scale-90",
                  currentColor === item.color ? "border-[#2B2621] scale-110 shadow-md" : "border-transparent shadow-sm"
                )}
                style={{ backgroundColor: item.color }}
                title={item.name}
              />
            ))}
          </div>
        </div>

        {/* 윤곽선 서브섹션 — 같은 박스 안에 구분선만 두고 이어 배치 */}
        <div className="border-t border-gray-200/70 pt-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-black text-gray-500">윤곽선 두께</span>
            <span className="text-[10px] font-black tabular-nums text-gray-800">{strokeWidth}px</span>
          </div>
          <input
            type="range"
            min="0"
            max="8"
            step="1"
            value={strokeWidth}
            onChange={(e) => handleStrokeWidthChange(parseInt(e.target.value, 10))}
            className="h-1.5 w-full cursor-pointer rounded-lg bg-gray-200 accent-gray-900 appearance-none"
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-gray-500">윤곽선 색</span>
              <div
                className="w-3 h-3 rounded-full border border-gray-200 shadow-sm"
                style={{ backgroundColor: strokeColor }}
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenColorPicker(strokeColor, handleStrokeColorChange)}
              className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors active:scale-95"
              title="커스텀 색상 선택"
            >
              <Palette size={12} className="text-gray-600" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {FRAME_COLORS.map((item) => (
              <button
                key={item.color}
                type="button"
                onClick={() => handleStrokeColorChange(item.color)}
                className={cn(
                  "w-6 h-6 rounded-full border transition-all active:scale-90",
                  strokeColor === item.color ? "border-[#2B2621] scale-110 shadow-md" : "border-transparent shadow-sm"
                )}
                style={{ backgroundColor: item.color }}
                title={item.name}
              />
            ))}
          </div>
        </div>
        
        {/* 배경색 서브섹션 */}
        <div className="border-t border-gray-200/70 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-gray-500">배경 색상</span>
              <div
                className={cn(
                  "w-3 h-3 rounded-full border shadow-sm relative overflow-hidden",
                  textBgColor === "transparent" ? "border-red-300" : "border-gray-200"
                )}
                style={{ backgroundColor: textBgColor === "transparent" ? "#ffffff" : textBgColor }}
              >
                {textBgColor === "transparent" && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-[120%] h-px bg-red-400 rotate-45" />
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenColorPicker(textBgColor === "transparent" ? "#000000" : textBgColor, handleTextBgColorChange)}
              className="cursor-pointer p-1.5 bg-white rounded-lg border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors active:scale-95"
              title="커스텀 색상 선택"
            >
              <Palette size={12} className="text-gray-600" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleTextBgColorChange("transparent")}
              className={cn(
                "w-6 h-6 rounded-full border transition-all active:scale-90 relative overflow-hidden flex items-center justify-center",
                textBgColor === "transparent" ? "border-[#2B2621] scale-110 shadow-md bg-white" : "border-gray-200 bg-white shadow-sm hover:bg-gray-50"
              )}
              title="배경 없음"
            >
              <div className="absolute w-[120%] h-px bg-red-400 rotate-45" />
            </button>
            {FRAME_COLORS.map((item) => (
              <button
                key={item.color}
                type="button"
                onClick={() => handleTextBgColorChange(item.color)}
                className={cn(
                  "w-6 h-6 rounded-full border transition-all active:scale-90",
                  textBgColor === item.color ? "border-[#2B2621] scale-110 shadow-md" : "border-transparent shadow-sm"
                )}
                style={{ backgroundColor: item.color }}
                title={item.name}
              />
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
