import { useRef, useCallback } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { Canvas, Object as FabricObject, IText } from "fabric";

interface UseEditorShortcutsProps {
  fabricCanvas: Canvas | null;
  setActiveTab: (tab: string | null) => void;
  addText: () => void;
  deleteSelected: () => void;
  cloneObject: () => Promise<void> | void;
  undo: (canvas: Canvas | null) => void;
  redo: (canvas: Canvas | null) => void;
  saveToHistory: (canvas: Canvas | null) => void;
  enabled?: boolean;
}

const NUDGE_SMALL = 1;
const NUDGE_LARGE = 10;

export function useEditorShortcuts({
  fabricCanvas,
  setActiveTab,
  addText,
  deleteSelected,
  cloneObject,
  undo,
  redo,
  saveToHistory,
  enabled = true,
}: UseEditorShortcutsProps) {
  const clipboardRef = useRef<FabricObject | null>(null);

  const isTypingTarget = useCallback(() => {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      (el as HTMLElement).isContentEditable
    );
  }, []);

  const isEditingIText = useCallback(() => {
    const active = fabricCanvas?.getActiveObject();
    return active instanceof IText && (active as IText).isEditing;
  }, [fabricCanvas]);

  const blocked = useCallback(
    () => !enabled || isTypingTarget() || isEditingIText(),
    [enabled, isTypingTarget, isEditingIText],
  );

  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (!fabricCanvas) return;
      const active = fabricCanvas.getActiveObject();
      if (!active) return;
      active.set({
        left: (active.left ?? 0) + dx,
        top: (active.top ?? 0) + dy,
      });
      active.setCoords();
      fabricCanvas.requestRenderAll();
    },
    [fabricCanvas],
  );

  const commitNudge = useCallback(() => {
    if (!fabricCanvas) return;
    saveToHistory(fabricCanvas);
  }, [fabricCanvas, saveToHistory]);

  // V: 선택 도구로 전환 (패널 닫기 + 드로잉 모드 해제는 EditorView useEffect가 처리)
  useHotkeys(
    "v",
    () => {
      if (blocked()) return;
      setActiveTab(null);
    },
    { preventDefault: true },
    [blocked, setActiveTab],
  );

  // T: 텍스트 추가
  useHotkeys(
    "t",
    () => {
      if (blocked()) return;
      setActiveTab("text");
      addText();
    },
    { preventDefault: true },
    [blocked, setActiveTab, addText],
  );

  // P: 그리기 도구
  useHotkeys(
    "p",
    () => {
      if (blocked()) return;
      setActiveTab("draw");
    },
    { preventDefault: true },
    [blocked, setActiveTab],
  );

  // S: 스티커
  useHotkeys(
    "s",
    () => {
      if (blocked()) return;
      setActiveTab("sticker");
    },
    { preventDefault: true },
    [blocked, setActiveTab],
  );

  // B: 배경
  useHotkeys(
    "b",
    () => {
      if (blocked()) return;
      setActiveTab("background");
    },
    { preventDefault: true },
    [blocked, setActiveTab],
  );

  // Delete / Backspace: 선택 객체 삭제
  useHotkeys(
    "delete, backspace",
    () => {
      if (blocked()) return;
      if (!fabricCanvas?.getActiveObject()) return;
      deleteSelected();
    },
    { preventDefault: true },
    [blocked, fabricCanvas, deleteSelected],
  );

  // Ctrl+C: 활성 객체 클립보드에 복사
  useHotkeys(
    "mod+c",
    async () => {
      if (blocked()) return;
      const active = fabricCanvas?.getActiveObject();
      if (!active) return;
      try {
        clipboardRef.current = await active.clone();
      } catch (err) {
        console.error("Copy failed:", err);
      }
    },
    { preventDefault: true },
    [blocked, fabricCanvas],
  );

  // Ctrl+V: 클립보드에 저장된 객체 붙여넣기 (없으면 활성 객체 복제)
  useHotkeys(
    "mod+v",
    async () => {
      if (blocked() || !fabricCanvas) return;
      const stored = clipboardRef.current;
      if (stored) {
        try {
          const cloned = await stored.clone();
          cloned.set({
            left: (stored.left ?? 0) + 20,
            top: (stored.top ?? 0) + 20,
          });
          if ((stored as { name?: string }).name?.startsWith("slot")) {
            (cloned as unknown as { name?: string }).name = `slot-manual-${Date.now()}`;
          }
          fabricCanvas.add(cloned);
          fabricCanvas.setActiveObject(cloned);
          fabricCanvas.requestRenderAll();
        } catch (err) {
          console.error("Paste failed:", err);
        }
        return;
      }
      // 클립보드가 비어 있으면 선택 객체를 그 자리에서 복제
      if (fabricCanvas.getActiveObject()) {
        await cloneObject();
      }
    },
    { preventDefault: true },
    [blocked, fabricCanvas, cloneObject],
  );

  // Ctrl+D: 빠른 복제 (인스타 스토리식)
  useHotkeys(
    "mod+d",
    async () => {
      if (blocked() || !fabricCanvas?.getActiveObject()) return;
      await cloneObject();
    },
    { preventDefault: true },
    [blocked, fabricCanvas, cloneObject],
  );

  // Ctrl+Z: undo
  useHotkeys(
    "mod+z",
    () => {
      if (blocked()) return;
      undo(fabricCanvas);
    },
    { preventDefault: true },
    [blocked, fabricCanvas, undo],
  );

  // Ctrl+Shift+Z / Ctrl+Y: redo
  useHotkeys(
    "mod+shift+z, mod+y",
    () => {
      if (blocked()) return;
      redo(fabricCanvas);
    },
    { preventDefault: true },
    [blocked, fabricCanvas, redo],
  );

  // 방향키: 1px 미세 이동 (Shift 누르면 10px)
  useHotkeys(
    "up",
    () => {
      if (blocked()) return;
      nudge(0, -NUDGE_SMALL);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "down",
    () => {
      if (blocked()) return;
      nudge(0, NUDGE_SMALL);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "left",
    () => {
      if (blocked()) return;
      nudge(-NUDGE_SMALL, 0);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "right",
    () => {
      if (blocked()) return;
      nudge(NUDGE_SMALL, 0);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );

  useHotkeys(
    "shift+up",
    () => {
      if (blocked()) return;
      nudge(0, -NUDGE_LARGE);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "shift+down",
    () => {
      if (blocked()) return;
      nudge(0, NUDGE_LARGE);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "shift+left",
    () => {
      if (blocked()) return;
      nudge(-NUDGE_LARGE, 0);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );
  useHotkeys(
    "shift+right",
    () => {
      if (blocked()) return;
      nudge(NUDGE_LARGE, 0);
      commitNudge();
    },
    { preventDefault: true },
    [blocked, nudge, commitNudge],
  );

  // Escape: 선택 해제 + 패널 닫기
  useHotkeys(
    "esc",
    () => {
      if (!enabled || isTypingTarget()) return;
      if (isEditingIText()) {
        (fabricCanvas?.getActiveObject() as IText)?.exitEditing?.();
        fabricCanvas?.requestRenderAll();
        return;
      }
      fabricCanvas?.discardActiveObject();
      fabricCanvas?.requestRenderAll();
      setActiveTab(null);
    },
    { preventDefault: false, enableOnFormTags: false },
    [enabled, isTypingTarget, isEditingIText, fabricCanvas, setActiveTab],
  );
}
