// Text tool panel state.
//
// Owns the four text-tool inputs (color, font, size multiplier,
// stroke) and keeps them in sync with the currently selected drawText
// op in both directions:
//
//  - panel → op: each setter, when a drawText op is selected, also
//    pushes the change onto that op so panel tweaks edit the existing
//    text instead of only affecting the next "텍스트 추가" press.
//  - op → panel: when the selection changes to a drawText op, mirror
//    its properties back into panel state so the user can keep
//    editing without re-entering every setting. This also flips the
//    tool to 'text' so the panel is visible.

import { useEffect, useState } from 'react';

import {
  matchTextFontId,
  TEXT_COLORS,
  TEXT_FONTS,
  TEXT_SIZE_DEFAULT_MULTIPLIER,
  TEXT_SIZE_MAX_MULTIPLIER,
  TEXT_SIZE_MIN_MULTIPLIER,
  Tool,
} from '@/components/editor/editorConstants';
import { ensureFont } from '@/lib/fonts/fontLoader';
import {
  CreateCanvasOp,
  DrawTextOp,
  Operation,
} from '@/lib/operations';

type Args = {
  canvasOp: CreateCanvasOp;
  selectedTextOp: DrawTextOp | null;
  updateOp: (id: string, patch: Partial<Operation>) => void;
  setTool: (tool: Tool) => void;
};

export function useTextToolState({ canvasOp, selectedTextOp, updateOp, setTool }: Args) {
  const [textColor, setTextColor] = useState(TEXT_COLORS[0]);
  const [textFontId, setTextFontId] = useState(TEXT_FONTS[0].id);
  const [textSizeMultiplier, setTextSizeMultiplier] = useState(TEXT_SIZE_DEFAULT_MULTIPLIER);
  const [textStrokeColor, setTextStrokeColor] = useState<string | null>(null);

  // When the user selects an existing drawText element, switch to the
  // text tool and mirror all of the op's properties into the panel.
  useEffect(() => {
    if (!selectedTextOp) return;
    setTool('text');
    setTextColor(selectedTextOp.color);
    setTextStrokeColor(selectedTextOp.strokeColor ?? null);
    if (canvasOp.width > 0) {
      const multiplier = selectedTextOp.fontSize / canvasOp.width;
      setTextSizeMultiplier(
        Math.min(TEXT_SIZE_MAX_MULTIPLIER, Math.max(TEXT_SIZE_MIN_MULTIPLIER, multiplier)),
      );
    }
    setTextFontId(matchTextFontId(selectedTextOp));
    // Only mirror when selection identity changes, not on every property
    // edit — otherwise the panel would fight live edits coming from below.
  }, [selectedTextOp?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedTextId = selectedTextOp?.id ?? null;

  const onTextColorChange = (c: string) => {
    setTextColor(c);
    if (selectedTextId) updateOp(selectedTextId, { color: c });
  };

  const onTextFontIdChange = (id: string) => {
    setTextFontId(id);
    const font = TEXT_FONTS.find((f) => f.id === id) ?? TEXT_FONTS[0];
    // Kick off the lazy download for this font; RN and Skia will fall
    // back to system glyphs until the bytes land. Fire-and-forget — the
    // panel subscribes to font state separately for the spinner.
    ensureFont(id).catch(() => {});
    if (selectedTextId) {
      updateOp(selectedTextId, {
        fontFamily: font.family,
        weight: font.weight,
      });
    }
  };

  const onTextSizeMultiplierChange = (v: number) => {
    setTextSizeMultiplier(v);
    if (selectedTextId) {
      updateOp(selectedTextId, { fontSize: Math.round(canvasOp.width * v) });
    }
  };

  const onTextStrokeColorChange = (c: string | null) => {
    setTextStrokeColor(c);
    if (selectedTextId) {
      updateOp(selectedTextId, { strokeColor: c ?? undefined });
    }
  };

  return {
    textColor,
    textFontId,
    textSizeMultiplier,
    textStrokeColor,
    setTextColor: onTextColorChange,
    setTextFontId: onTextFontIdChange,
    setTextSizeMultiplier: onTextSizeMultiplierChange,
    setTextStrokeColor: onTextStrokeColorChange,
  };
}
