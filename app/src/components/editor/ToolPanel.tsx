import { Image } from 'expo-image';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  BG_COLORS,
  DRAW_COLORS,
  DRAW_SIZES,
  TEXT_COLORS,
  TEXT_FONTS,
  TEXT_SIZE_MAX_MULTIPLIER,
  TEXT_SIZE_MIN_MULTIPLIER,
  TEXT_STROKE_COLORS,
  Tool,
} from '@/components/editor/editorConstants';
import { Slider } from '@/components/editor/Slider';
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
  drawColor: string;
  drawSize: number;
  setDrawColor: (c: string) => void;
  setDrawSize: (s: number) => void;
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
  onCommitDraw,
  onClearDraw,
  onBg,
  drawColor,
  drawSize,
  setDrawColor,
  setDrawSize,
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
  onGallery,
  onCamera,
}: {
  onGallery: () => void;
  onCamera: () => void;
}) {
  return (
    <>
      <Text style={styles.label}>이미지</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoToolBtn icon="image" label="갤러리" onPress={onGallery} />
        <PhotoToolBtn icon="camera" label="촬영" onPress={onCamera} />
      </View>
    </>
  );
}

function CameraTool({ onAddPhoto }: { onAddPhoto: () => void }) {
  return (
    <>
      <Text style={styles.label}>카메라</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoToolBtn icon="plus" label="영역 추가" onPress={onAddPhoto} />
      </View>
    </>
  );
}

function TextTool({
  onAddText,
  textColor,
  textFontId,
  textSizeMultiplier,
  textStrokeColor,
  setTextColor,
  setTextFontId,
  setTextSizeMultiplier,
  setTextStrokeColor,
}: {
  onAddText: () => void;
  textColor: string;
  textFontId: string;
  textSizeMultiplier: number;
  textStrokeColor: string | null;
  setTextColor: (c: string) => void;
  setTextFontId: (id: string) => void;
  setTextSizeMultiplier: (v: number) => void;
  setTextStrokeColor: (c: string | null) => void;
}) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={styles.label}>텍스트</Text>
      {/* Row 1: font chips + add button */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }}>
          {TEXT_FONTS.map((f) => {
            const active = textFontId === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setTextFontId(f.id)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: active ? ThemeA.ink : ThemeA.card,
                  borderWidth: 1,
                  borderColor: active ? ThemeA.ink : ThemeA.line,
                }}>
                <Text style={{ color: active ? ThemeA.bg : ThemeA.ink, fontFamily: f.family, fontWeight: f.weight, fontSize: 12 }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable
          onPress={onAddText}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 7,
            borderRadius: 10,
            backgroundColor: ThemeA.ink,
          }}>
          <Icon name="plus" size={13} color="#fff" />
          <Text style={{ fontSize: 11, color: '#fff', fontWeight: '700' }}>추가</Text>
        </Pressable>
      </View>
      {/* Row 2: size slider + fill color dots */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Slider
          value={textSizeMultiplier}
          min={TEXT_SIZE_MIN_MULTIPLIER}
          max={TEXT_SIZE_MAX_MULTIPLIER}
          onChange={setTextSizeMultiplier}
          style={{ flex: 1 }}
        />
        <View style={{ width: 1, height: 18, backgroundColor: ThemeA.line }} />
        {TEXT_COLORS.map((c) => {
          const active = textColor === c;
          return (
            <Pressable
              key={c}
              onPress={() => setTextColor(c)}
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: c,
                borderWidth: active ? 2.5 : 1,
                borderColor: active ? ThemeA.accent : ThemeA.line,
              }}
            />
          );
        })}
      </View>
      {/* Row 3: stroke (outline) color dots. `null` entry = no stroke. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={styles.subLabel}>테두리</Text>
        {TEXT_STROKE_COLORS.map((c) => {
          const active = textStrokeColor === c;
          return (
            <Pressable
              key={c ?? 'none'}
              onPress={() => setTextStrokeColor(c)}
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: c ?? '#fff',
                borderWidth: active ? 2.5 : 1,
                borderColor: active ? ThemeA.accent : ThemeA.line,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {c === null && (
                <View
                  style={{
                    width: 16,
                    height: 1.5,
                    backgroundColor: ThemeA.muted,
                    transform: [{ rotate: '-45deg' }],
                  }}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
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
    <>
      <Text style={styles.label}>그리기</Text>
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
    </>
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
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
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
      }}>
      <Icon name={icon} size={20} color={ThemeA.ink} />
      <Text style={{ fontSize: 10, color: ThemeA.ink2 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Fixed height keeps the canvas stable when the user switches tools.
  // Text tool content is tallest (3 rows: font chips, size+fill, stroke).
  panel: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    backgroundColor: ThemeA.bg,
    borderTopWidth: 1,
    borderTopColor: ThemeA.line,
    height: 150,
    overflow: 'hidden',
  },
  label: { fontSize: 11, color: ThemeA.ink2, marginBottom: 8 },
  subLabel: { fontSize: 11, color: ThemeA.ink2, marginRight: 4 },
});
