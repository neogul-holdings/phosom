import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Tool } from '@/components/editor/editorConstants';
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
  onAddText: () => void;
  onCamera: () => void;
  onAddSticker: (uri: string) => void;
  onRequestNewSticker: () => void;
  onLongPressUserSticker?: (sticker: UserSticker) => void;
  userStickerRefreshKey?: number;
  onCommitDraw: () => void;
  onClearDraw: () => void;
  onBg: (c: string) => void;
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
  textDraft: string;
  onChangeDraft: (s: string) => void;
  isEditingText: boolean;
  textColor: string;
  textFontId: string;
  textSizeMultiplier: number;
  textStrokeColor: string | null;
  setTextColor: (c: string) => void;
  setTextFontId: (id: string) => void;
  setTextSizeMultiplier: (v: number) => void;
  setTextStrokeColor: (c: string | null) => void;
};

export function ToolPanel({
  tool,
  onAddPhoto,
  onGallery,
  onAddText,
  onCamera,
  onAddSticker,
  onRequestNewSticker,
  onLongPressUserSticker,
  userStickerRefreshKey,
  onCommitDraw,
  onClearDraw,
  onBg,
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
  textDraft,
  onChangeDraft,
  isEditingText,
  textColor,
  textFontId,
  textSizeMultiplier,
  textStrokeColor,
  setTextColor,
  setTextFontId,
  setTextSizeMultiplier,
  setTextStrokeColor,
}: Props) {
  return (
    <View style={styles.panel}>
      {tool === 'photo' && <PhotoTool onGallery={onGallery} onCamera={onCamera} />}
      {tool === 'camera' && <CameraTool onAddPhoto={onAddPhoto} />}
      {tool === 'text' && (
        <TextTool
          onAddText={onAddText}
          textDraft={textDraft}
          onChangeDraft={onChangeDraft}
          isEditing={isEditingText}
          textColor={textColor}
          textFontId={textFontId}
          textSizeMultiplier={textSizeMultiplier}
          textStrokeColor={textStrokeColor}
          setTextColor={setTextColor}
          setTextFontId={setTextFontId}
          setTextSizeMultiplier={setTextSizeMultiplier}
          setTextStrokeColor={setTextStrokeColor}
        />
      )}
      {tool === 'sticker' && (
        <StickerTool
          onAddSticker={onAddSticker}
          onRequestNewSticker={onRequestNewSticker}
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
