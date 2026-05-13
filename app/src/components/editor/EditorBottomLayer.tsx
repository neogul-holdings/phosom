// Floating bottom strip with the active tool panel and the tool-rail
// selector. Pulled out of EditorBody so the screen file shows the
// orchestration shape — canvas / top bar / bottom panel / overlays —
// at a glance. The keyboard-shift transform comes in as the
// `bottomPanelStyle` prop, matching what useEditorKeyboardShift hands
// back, so the bottom strip slides up cleanly with the soft keyboard
// during inline text edit.

import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Tool } from '@/components/editor/editorConstants';
import type { DrawToolState } from '@/components/editor/hooks/useDrawToolState';
import type { TextToolState } from '@/components/editor/hooks/useTextToolState';
import type { StickerToolHandlers } from '@/components/editor/tools/StickerTool';
import { ToolPanel } from '@/components/editor/ToolPanel';
import { ToolRail } from '@/components/editor/ToolRail';

type Props = {
  tool: Tool;
  onSelectTool: (tool: Tool) => void;
  bottomInset: number;
  bottomPanelStyle: StyleProp<ViewStyle>;
  text: TextToolState;
  draw: DrawToolState;
  sticker: StickerToolHandlers;
  onAddPhoto: () => void;
  onGallery: () => void;
  onCamera: () => void;
  onCommitDraw: () => void;
  onClearDraw: () => void;
  onBg: (c: string) => void;
};

export function EditorBottomLayer({
  tool,
  onSelectTool,
  bottomInset,
  bottomPanelStyle,
  text,
  draw,
  sticker,
  onAddPhoto,
  onGallery,
  onCamera,
  onCommitDraw,
  onClearDraw,
  onBg,
}: Props) {
  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, bottomPanelStyle]}>
      <View style={{ minHeight: 150, justifyContent: 'flex-end' }}>
        <ToolPanel
          tool={tool}
          onAddPhoto={onAddPhoto}
          onGallery={onGallery}
          onCamera={onCamera}
          onCommitDraw={onCommitDraw}
          onClearDraw={onClearDraw}
          onBg={onBg}
          text={text}
          draw={draw}
          sticker={sticker}
        />
      </View>

      <ToolRail tool={tool} onSelect={onSelectTool} bottomInset={bottomInset} />
    </Animated.View>
  );
}
