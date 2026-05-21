import { useState, useCallback, useRef } from "react";
import { Canvas } from "fabric";

import { refreshSlotCaptureLabels } from "../utils/refreshSlotCaptureLabels";

export function useEditorHistory() {
  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const isInternalChangeRef = useRef(false);

  const saveToHistory = useCallback((fabricCanvas: Canvas | null) => {
    if (isInternalChangeRef.current || !fabricCanvas) return;
    
    const json = JSON.stringify(
      fabricCanvas.toObject([
        "name",
        "selectable",
        "evented",
        "hasControls",
        "hasBorders",
        "rx",
        "ry",
        "stroke",
        "strokeWidth",
        "strokeDashArray",
      ]),
    );
    
    setHistory((prev) => {
      const newHistory = [...prev, json];
      if (newHistory.length > 20) newHistory.shift();
      return newHistory;
    });
    setRedoStack([]);
  }, []);

  const undo = useCallback((fabricCanvas: Canvas | null) => {
    if (!fabricCanvas || history.length <= 1) return;
    
    isInternalChangeRef.current = true;
    const current = history[history.length - 1];
    const prev = history[history.length - 2];

    setRedoStack((stack) => [...stack, current]);
    setHistory((h) => h.slice(0, -1));

    fabricCanvas.loadFromJSON(prev).then(() => {
      refreshSlotCaptureLabels(fabricCanvas);
      fabricCanvas.requestRenderAll();
      setTimeout(() => {
        isInternalChangeRef.current = false;
      }, 100); // Increased timeout slightly for safety
    });
  }, [history]);

  const redo = useCallback((fabricCanvas: Canvas | null) => {
    if (!fabricCanvas || redoStack.length === 0) return;
    
    isInternalChangeRef.current = true;
    const next = redoStack[redoStack.length - 1];

    setRedoStack((stack) => stack.slice(0, -1));
    setHistory((h) => [...h, next]);

    fabricCanvas.loadFromJSON(next).then(() => {
      refreshSlotCaptureLabels(fabricCanvas);
      fabricCanvas.renderAll();
      setTimeout(() => {
        isInternalChangeRef.current = false;
      }, 100);
    });
  }, [redoStack]);

  return {
    saveToHistory,
    undo,
    redo,
    canUndo: history.length > 1,
    canRedo: redoStack.length > 0,
    setHistory,
  };
}
