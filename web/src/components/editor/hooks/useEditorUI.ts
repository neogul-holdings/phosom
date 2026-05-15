import { useState, useEffect, useCallback, useRef } from "react";

export function useEditorUI() {
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [panelHeight, setPanelHeight] = useState(300);
  const [isMinimized, setIsMinimized] = useState(false);
  const isResizing = useRef(false);
  const panelHeightRef = useRef(panelHeight);

  // 패널 높이 상태와 Ref 동기화
  useEffect(() => {
    panelHeightRef.current = panelHeight;
  }, [panelHeight]);

  // 탭 변경 시 패널 높이 및 최소화 상태 초기화
  useEffect(() => {
    if (activeTab) {
      setPanelHeight(300);
      setIsMinimized(false);
    }
  }, [activeTab]);

  /**
   * currentTab: caller passes latest activeTab so a second tap on "그리기"
   * can re-enable drawing instead of toggling the panel closed.
   */
  const handleTabChange = useCallback(
    (tabId: string, setIsDrawing?: (val: boolean) => void, currentTab?: string | null) => {
      if (tabId === "draw" && currentTab === "draw") {
        setIsDrawing?.(false);
        queueMicrotask(() => setIsDrawing?.(true));
        return;
      }
      // 같은 탭 재클릭 + 접힌 상태면 닫지 말고 펼치기
      if (currentTab === tabId && isMinimized) {
        setIsMinimized(false);
        return;
      }
      let nextTab: string | null = null;
      setActiveTab((prev) => {
        const isCurrentTab = prev === tabId;
        nextTab = isCurrentTab ? null : tabId;
        return nextTab;
      });
      if (setIsDrawing && nextTab === "draw") {
        setIsDrawing(true);
      }
    },
    [isMinimized]
  );

  const handleResizing = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isResizing.current) return;

    const clientY = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
    const newHeight = window.innerHeight - clientY - 104;

    if (newHeight > 0 && newHeight < window.innerHeight * 0.45) {
      setPanelHeight(newHeight);
    }
  }, []);

  const stopResizing = useCallback(() => {
    if (!isResizing.current) return;
    isResizing.current = false;
    document.removeEventListener("mousemove", handleResizing);
    document.removeEventListener("mouseup", stopResizing);
    document.removeEventListener("touchmove", handleResizing);
    document.removeEventListener("touchend", stopResizing);

    if (panelHeightRef.current < 120) {
      if (activeTab === "draw") {
        setIsMinimized(true);
      } else {
        setActiveTab(null);
      }
    } else if (panelHeightRef.current < 150) {
      setPanelHeight(150);
    }
  }, [activeTab, handleResizing]);

  const startResizing = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      isResizing.current = true;
      document.addEventListener("mousemove", handleResizing);
      document.addEventListener("mouseup", stopResizing);
      document.addEventListener("touchmove", handleResizing);
      document.addEventListener("touchend", stopResizing);
    },
    [handleResizing, stopResizing]
  );

  return {
    activeTab,
    setActiveTab,
    panelHeight,
    setPanelHeight,
    isMinimized,
    setIsMinimized,
    startResizing,
    handleTabChange,
  };
}
