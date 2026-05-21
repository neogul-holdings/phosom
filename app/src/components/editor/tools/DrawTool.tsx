import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { DRAW_COLORS, DRAW_SIZES } from '@/components/editor/editorConstants';
import type { DrawToolState } from '@/components/editor/hooks/useDrawToolState';
import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';

import { toolStyles } from './toolStyles';

type Props = {
  draw: DrawToolState;
  onCommitDraw: () => void;
  onClearDraw: () => void;
};

export function DrawTool({ draw, onCommitDraw, onClearDraw }: Props) {
  const { drawColor, drawSize, setDrawColor, setDrawSize } = draw;
  return (
    <>
      <Text style={toolStyles.label}>그리기</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {DRAW_SIZES.map((s) => (
          <Pressable
            key={s}
            onPress={() => setDrawSize(s)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              // Selected state mirrors the colour swatches' accent ring.
              // The previous ThemeA.bg fill was white-on-white against the
              // white panel, so the selection was invisible — S14P31F201-427.
              borderWidth: 2,
              borderColor: drawSize === s ? ThemeA.accent : 'transparent',
              backgroundColor: drawSize === s ? ThemeA.bg2 : 'transparent',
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
