import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Tool } from '@/components/editor/editorConstants';
import type { TextToolState } from '@/components/editor/hooks/useTextToolState';
import { BgTool } from '@/components/editor/tools/BgTool';
import { DrawTool } from '@/components/editor/tools/DrawTool';
import { CameraTool, PhotoTool } from '@/components/editor/tools/PhotoTool';
import { StickerTool } from '@/components/editor/tools/StickerTool';
import { TextTool } from '@/components/editor/tools/TextTool';
import { Spacing, ThemeA } from '@/constants/theme';
import type { UserSticker } from '@/lib/assets/UserStickerStore';

type Props = {
  tool: Tool;
  onAddPhoto: () => void;
  onGallery: () => void;
  onCamera: () => void;
  onAddSticker: (uri: string) => void;
  onRequestNewSticker: () => void;
  onOpenStickerBrowser: () => void;
  onLongPressUserSticker?: (sticker: UserSticker) => void;
  userStickerRefreshKey?: number;
  onCommitDraw: () => void;
  onClearDraw: () => void;
  onBg: (c: string) => void;
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
  text: TextToolState;
};

export function ToolPanel({
  tool,
  onAddPhoto,
  onGallery,
  onCamera,
  onAddSticker,
  onRequestNewSticker,
  onOpenStickerBrowser,
  onLongPressUserSticker,
  userStickerRefreshKey,
  onCommitDraw,
  onClearDraw,
  onBg,
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
  text,
}: Props) {
  return (
    <View style={styles.panel}>
      {tool === 'photo' && <PhotoTool onGallery={onGallery} onCamera={onCamera} />}
      {tool === 'camera' && <CameraTool onAddPhoto={onAddPhoto} />}
      {tool === 'text' && <TextTool text={text} />}
      {tool === 'sticker' && (
        <StickerTool
          onAddSticker={onAddSticker}
          onRequestNewSticker={onRequestNewSticker}
          onOpenBrowser={onOpenStickerBrowser}
          onLongPressUserSticker={onLongPressUserSticker}
          refreshKey={userStickerRefreshKey}
        />
      )}
      {tool === 'draw' && (
        <DrawTool
          drawColor={drawColor}
          drawSize={drawSize}
          setDrawColor={setDrawColor}
          setDrawSize={setDrawSize}
          onCommitDraw={onCommitDraw}
          onClearDraw={onClearDraw}
        />
      )}
      {tool === 'bg' && <BgTool onBg={onBg} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
  },
});
