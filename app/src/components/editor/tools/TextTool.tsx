import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  TEXT_COLORS,
  TEXT_FONTS,
  TEXT_SIZE_MAX_MULTIPLIER,
  TEXT_SIZE_MIN_MULTIPLIER,
  TEXT_STROKE_COLORS,
} from '@/components/editor/editorConstants';
import { Slider } from '@/components/editor/Slider';
import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import { useFontStates } from '@/lib/fonts/fontLoader';

import { toolStyles } from './toolStyles';

type Props = {
  onAddText: () => void;
  textColor: string;
  textFontId: string;
  textSizeMultiplier: number;
  textStrokeColor: string | null;
  setTextColor: (c: string) => void;
  setTextFontId: (id: string) => void;
  setTextSizeMultiplier: (v: number) => void;
  setTextStrokeColor: (c: string | null) => void;
};

export function TextTool({
  onAddText,
  textColor,
  textFontId,
  textSizeMultiplier,
  textStrokeColor,
  setTextColor,
  setTextFontId,
  setTextSizeMultiplier,
  setTextStrokeColor,
}: Props) {
  const fontStates = useFontStates();
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }}>
          {TEXT_FONTS.map((f) => {
            const active = textFontId === f.id;
            const state = fontStates[f.id] ?? 'idle';
            const loading = state === 'loading';
            const errored = state === 'error';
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
                  borderColor: errored
                    ? ThemeA.accent
                    : active
                      ? ThemeA.ink
                      : ThemeA.line,
                }}>
                <Text
                  style={{
                    color: active ? ThemeA.bg : ThemeA.ink,
                    // Only render with the catalog family once it's loaded —
                    // before that, the system fallback prevents a styled
                    // chip from drawing the label as missing glyphs.
                    fontFamily: state === 'loaded' ? f.family : undefined,
                    fontWeight: String(f.weight) as any,
                    fontSize: 12,
                    opacity: loading ? 0.5 : 1,
                  }}>
                  {f.label}
                </Text>
                {loading && (
                  <View pointerEvents="none" style={fontChipStyles.spinnerOverlay}>
                    <ActivityIndicator
                      size="small"
                      color={active ? ThemeA.bg : ThemeA.ink}
                    />
                  </View>
                )}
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
          <Text style={{ fontSize: 11, color: '#fff', fontWeight: '700' }}>텍스트 추가</Text>
        </Pressable>
      </View>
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={toolStyles.subLabel}>테두리</Text>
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

const fontChipStyles = StyleSheet.create({
  spinnerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0)',
  },
});
