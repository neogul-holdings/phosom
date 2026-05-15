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

import { useCallback, useEffect, useState } from 'react';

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
  uid,
} from '@/lib/operations';

type Args = {
  canvasOp: CreateCanvasOp;
  selectedTextOp: DrawTextOp | null;
  updateOp: (id: string, patch: Partial<Operation>) => void;
  setTool: (tool: Tool) => void;
  /** Op writer used by addText to insert a fresh drawText. The hook
      pre-selects the new op via this callback. */
  addOp: (op: Operation) => void;
  /** Opens inline text-edit on the freshly-created op so the keyboard
      surfaces immediately — `text.addText()` is the single entry point
      for "텍스트 추가" in the tool panel. */
  enterTextEdit: (id: string) => void;
};

export type TextToolState = {
  textColor: string;
  textFontId: string;
  textSizeMultiplier: number;
  textStrokeColor: string | null;
  setTextColor: (c: string) => void;
  setTextFontId: (id: string) => void;
  setTextSizeMultiplier: (v: number) => void;
  setTextStrokeColor: (c: string | null) => void;
  addText: () => void;
};

export function useTextToolState({
  canvasOp,
  selectedTextOp,
  updateOp,
  setTool,
  addOp,
  enterTextEdit,
}: Args): TextToolState {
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
    ensureFont(id).catch((err) => {
      console.warn('[phosom:fonts] textTool: ensureFont (font change) failed', id, err);
    });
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

  // Insert a fresh empty drawText op anchored near the canvas center
  // with the current panel settings, then immediately open inline edit
  // so the keyboard pops up and the user types straight onto the
  // canvas. The op stays empty until the first keystroke;
  // exitTextEdit drops it if the user bails without typing.
  const addText = useCallback(() => {
    const font = TEXT_FONTS.find((f) => f.id === textFontId) ?? TEXT_FONTS[0];
    // Kick off the lazy download for the chip's font; rendering falls
    // back to system glyphs until the bytes land.
    ensureFont(font.id).catch((err) => {
      console.warn('[phosom:fonts] textTool: ensureFont (addText) failed', font.id, err);
    });
    const id = uid('text');
    addOp({
      op: 'drawText',
      id,
      text: '',
      fontSize: Math.round(canvasOp.width * textSizeMultiplier),
      color: textColor,
      strokeColor: textStrokeColor ?? undefined,
      fontFamily: font.family,
      weight: font.weight,
      align: 'center',
      x: canvasOp.width * 0.1,
      y: canvasOp.height * 0.45,
      width: canvasOp.width * 0.8,
      height: canvasOp.height * 0.1,
      rotation: 0,
    });
    enterTextEdit(id);
  }, [
    addOp,
    canvasOp.width,
    canvasOp.height,
    enterTextEdit,
    textColor,
    textFontId,
    textSizeMultiplier,
    textStrokeColor,
  ]);

  return {
    textColor,
    textFontId,
    textSizeMultiplier,
    textStrokeColor,
    setTextColor: onTextColorChange,
    setTextFontId: onTextFontIdChange,
    setTextSizeMultiplier: onTextSizeMultiplierChange,
    setTextStrokeColor: onTextStrokeColorChange,
    addText,
  };
}
