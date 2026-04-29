import React from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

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

import { toolStyles } from './toolStyles';

type Props = {
  onAddText: () => void;
  textDraft: string;
  onChangeDraft: (s: string) => void;
  isEditing: boolean;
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
  textDraft,
  onChangeDraft,
  isEditing,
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
    <View style={{ gap: 6 }}>
      <TextInput
        value={textDraft}
        onChangeText={onChangeDraft}
        onSubmitEditing={onAddText}
        returnKeyType="done"
        placeholder="텍스트를 입력하세요"
        placeholderTextColor={ThemeA.muted}
        style={{
          backgroundColor: ThemeA.card,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: ThemeA.line,
          paddingHorizontal: 12,
          paddingVertical: 6,
          color: ThemeA.ink,
          fontSize: 14,
        }}
      />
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
          {!isEditing && <Icon name="plus" size={13} color="#fff" />}
          <Text style={{ fontSize: 11, color: '#fff', fontWeight: '700' }}>
            {isEditing ? '완료' : '추가'}
          </Text>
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
