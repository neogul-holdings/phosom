import { useRef, useCallback } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { Canvas, Object as FabricObject, IText } from "fabric";
import { TOOL_SHORTCUTS } from "../constants/editorShortcuts";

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
  // fabric.clone()이 toObject/loadFromJSON 경로를 거치며 커스텀 name을 떨어뜨리므로
  // 복사 시점에 원본 이름을 별도로 보관해 붙여넣기 시 slot/sticker 복원에 사용.
  const clipboardNameRef = useRef<string | undefined>(undefined);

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

  // 방향키를 길게 누를 때 매 픽셀마다 히스토리에 쌓이지 않도록 디바운스 적용.
  // 마지막 nudge 이후 250ms 동안 추가 입력이 없을 때 한 번만 saveToHistory 호출.
  const nudgeSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitNudge = useCallback(() => {
    if (!fabricCanvas) return;
    if (nudgeSaveTimerRef.current) {
      clearTimeout(nudgeSaveTimerRef.current);
    }
    nudgeSaveTimerRef.current = setTimeout(() => {
      saveToHistory(fabricCanvas);
      nudgeSaveTimerRef.current = null;
    }, 250);
  }, [fabricCanvas, saveToHistory]);

  // 도구 단축키(V/T/P/S/B): TOOL_SHORTCUTS 상수가 단일 소스.
  // 키 → 동작 매핑이 단순(setActiveTab + 선택적 addText)해 하나의 useHotkeys로 처리.
  const toolHotkeys = TOOL_SHORTCUTS.map((s) => s.hotkey).join(", ");
  useHotkeys(
    toolHotkeys,
    (event, handler) => {
      if (blocked()) return;
      const pressed = handler.keys?.[0] ?? event.key.toLowerCase();
      const def = TOOL_SHORTCUTS.find((s) => s.hotkey === pressed);
      if (!def) return;
      setActiveTab(def.tab);
      if (def.triggersAddText) addText();
    },
    { preventDefault: true },
    [blocked, setActiveTab, addText],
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
        // clone()으로 떨어져나가기 전에 원본 name을 별도 보관
        clipboardNameRef.current = (active as unknown as { name?: string }).name;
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
      const storedName = clipboardNameRef.current;
      if (stored) {
        try {
          const cloned = await stored.clone();
          cloned.set({
            left: (stored.left ?? 0) + 20,
            top: (stored.top ?? 0) + 20,
          });
          // 복사 시점에 보관해둔 원본 name을 기반으로 복원
          // slot은 새 ID로, 그 외 (sticker 등)는 원본 name 그대로
          if (storedName?.startsWith("slot") && !storedName.includes("label")) {
            (cloned as unknown as { name?: string }).name = `slot-manual-${Date.now()}`;
          } else if (storedName) {
            (cloned as unknown as { name?: string }).name = storedName;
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
