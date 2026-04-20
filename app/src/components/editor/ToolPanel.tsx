import { Image } from 'expo-image';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  BG_COLORS,
  DRAW_COLORS,
  DRAW_SIZES,
  TEXT_COLORS,
  TEXT_FONTS,
  Tool,
} from '@/components/editor/editorConstants';
import { Icon, IconName } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';
import { STICKER_ASSETS, stickerUri } from '@/lib/stickerAssets';

type Props = {
  tool: Tool;
  onAddPhoto: () => void;
  onGallery: () => void;
  onAddText: () => void;
  onCamera: () => void;
  onAddSticker: (uri: string) => void;
  onCommitDraw: () => void;
  onClearDraw: () => void;
  onBg: (c: string) => void;
  onCropSelected: () => void;
  cropEnabled: boolean;
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
};

export function ToolPanel({
  tool,
  onAddPhoto,
  onGallery,
  onAddText,
  onCamera,
  onAddSticker,
  onCommitDraw,
  onClearDraw,
  onBg,
  onCropSelected,
  cropEnabled,
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
}: Props) {
  return (
    <View style={styles.panel}>
      {tool === 'photo' && (
        <PhotoTool
          onAddPhoto={onAddPhoto}
          onGallery={onGallery}
          onCamera={onCamera}
          onCropSelected={onCropSelected}
          cropEnabled={cropEnabled}
        />
      )}
      {tool === 'text' && <TextTool onAddText={onAddText} />}
      {tool === 'sticker' && <StickerTool onAddSticker={onAddSticker} />}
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

function PhotoTool({
  onAddPhoto,
  onGallery,
  onCamera,
  onCropSelected,
  cropEnabled,
}: {
  onAddPhoto: () => void;
  onGallery: () => void;
  onCamera: () => void;
  onCropSelected: () => void;
  cropEnabled: boolean;
}) {
  return (
    <>
      <Text style={styles.label}>사진 영역</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoToolBtn icon="plus" label="영역 추가" onPress={onAddPhoto} />
        <PhotoToolBtn icon="image" label="갤러리" onPress={onGallery} />
        <PhotoToolBtn icon="camera" label="촬영" onPress={onCamera} />
        <PhotoToolBtn
          icon="crop"
          label="자르기"
          onPress={cropEnabled ? onCropSelected : () => {}}
          disabled={!cropEnabled}
        />
      </View>
    </>
  );
}

function TextTool({ onAddText }: { onAddText: () => void }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={styles.label}>텍스트</Text>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={onAddText}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 10,
            backgroundColor: ThemeA.ink,
          }}>
          <Icon name="plus" size={14} color="#fff" />
          <Text style={{ fontSize: 12, color: '#fff', fontWeight: '700' }}>새 텍스트</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {TEXT_FONTS.map((f, i) => (
          <View
            key={f.id}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: i === 0 ? ThemeA.ink : ThemeA.card,
              borderWidth: i === 0 ? 0 : 1,
              borderColor: ThemeA.line,
            }}>
            <Text
              style={{
                color: i === 0 ? ThemeA.bg : ThemeA.ink,
                fontFamily: f.family,
                fontWeight: f.weight,
              }}>
              {f.label}
            </Text>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingTop: 8 }}>
        <Text style={styles.subLabel}>색상</Text>
        {TEXT_COLORS.map((c, i) => (
          <View
            key={c}
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: c,
              borderWidth: i === 0 ? 2 : 1,
              borderColor: i === 0 ? ThemeA.accent : ThemeA.line,
            }}
          />
        ))}
      </View>
    </>
  );
}

function StickerTool({ onAddSticker }: { onAddSticker: (uri: string) => void }) {
  return (
    <>
      <Text style={styles.label}>스티커</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {STICKER_ASSETS.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => onAddSticker(stickerUri(s.module))}
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              backgroundColor: ThemeA.card,
              borderWidth: 1,
              borderColor: ThemeA.line,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Image source={s.module} style={{ width: 34, height: 34 }} contentFit="contain" />
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

function DrawTool({
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
  onCommitDraw,
  onClearDraw,
}: {
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
  onCommitDraw: () => void;
  onClearDraw: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {DRAW_SIZES.map((s) => (
        <Pressable
          key={s}
          onPress={() => setDrawSize(s)}
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: drawSize === s ? ThemeA.bg : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <View
            style={{
              width: s * 2 + 2,
              height: s * 2 + 2,
              borderRadius: s + 1,
              backgroundColor: ThemeA.ink,
            }}
          />
        </Pressable>
      ))}
      <View style={{ width: 1, height: 20, backgroundColor: ThemeA.line, marginHorizontal: 2 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
        {DRAW_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setDrawColor(c)}
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: c,
              borderWidth: 2,
              borderColor: drawColor === c ? ThemeA.accent : ThemeA.line,
            }}
          />
        ))}
      </ScrollView>
      <View style={{ width: 1, height: 20, backgroundColor: ThemeA.line, marginHorizontal: 2 }} />
      <Pressable
        onPress={onClearDraw}
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: ThemeA.card,
          borderWidth: 1,
          borderColor: ThemeA.line,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="trash" size={15} color={ThemeA.ink} />
      </Pressable>
      <Pressable
        onPress={onCommitDraw}
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: ThemeA.ink,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="check" size={15} color="#fff" />
      </Pressable>
    </View>
  );
}

function BgTool({ onBg }: { onBg: (c: string) => void }) {
  return (
    <>
      <Text style={styles.label}>배경</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {BG_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => onBg(c)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: c,
              borderWidth: 1,
              borderColor: ThemeA.line,
            }}
          />
        ))}
      </ScrollView>
    </>
  );
}

function PhotoToolBtn({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderRadius: 12,
        backgroundColor: ThemeA.card,
        borderWidth: 1,
        borderColor: ThemeA.line,
        alignItems: 'center',
        gap: 4,
        opacity: disabled ? 0.4 : 1,
      }}>
      <Icon name={icon} size={20} color={ThemeA.ink} />
      <Text style={{ fontSize: 10, color: ThemeA.ink2 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Fixed height keeps the canvas stable when the user switches tools.
  // Text tool content is tallest; 140 fits without vertical clipping.
  panel: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
    height: 140,
    overflow: 'hidden',
  },
  label: { fontSize: 11, color: ThemeA.ink2, marginBottom: 8 },
  subLabel: { fontSize: 11, color: ThemeA.ink2, marginRight: 4 },
});
