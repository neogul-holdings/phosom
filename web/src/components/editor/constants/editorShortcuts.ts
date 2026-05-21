/**
 * 에디터 도구 단축키의 단일 소스(Single Source of Truth).
 *
 * - `useEditorShortcuts` 훅이 이 배열을 순회해 실제 hotkey를 바인딩
 * - `EditorHelpModal`이 같은 배열을 import해 사용자에게 노출
 *
 * 새로운 도구 단축키를 추가하거나 키를 바꿀 때는 이 파일만 수정하면 두 곳에 모두 반영됨.
 */

export interface ToolShortcutDef {
  /** react-hotkeys-hook에 전달되는 키 문자열 (소문자) */
  hotkey: string;
  /** 사용자에게 표시되는 키 캡 라벨들 (예: ["V"], ["Ctrl", "Z"]) */
  display: string[];
  /** 도움말 모달에서 보여줄 설명 */
  description: string;
  /** 활성화될 탭 id. null이면 패널 닫기(선택 도구) */
  tab: string | null;
  /** 도구 활성화와 동시에 객체를 즉시 추가해야 하는 경우 (예: T → 텍스트 추가) */
  triggersAddText?: boolean;
}

export const TOOL_SHORTCUTS: ToolShortcutDef[] = [
  { hotkey: "v", display: ["V"], description: "선택 도구", tab: null },
  { hotkey: "t", display: ["T"], description: "텍스트 도구", tab: "text", triggersAddText: true },
  { hotkey: "p", display: ["P"], description: "그리기 도구", tab: "draw" },
  { hotkey: "s", display: ["S"], description: "스티커", tab: "sticker" },
  { hotkey: "b", display: ["B"], description: "배경", tab: "background" },
];
