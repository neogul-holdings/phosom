import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Spacing, ThemeA } from '@/constants/theme';

import { ASPECT_PRESETS } from './cropMath';

type Props = {
  aspect: string;
  onPick: (id: string) => void;
};

export function AspectBar({ aspect, onPick }: Props) {
  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: Spacing.four }}>
        {ASPECT_PRESETS.map((a) => {
          const active = aspect === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onPick(a.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? '#fff' : 'rgba(255,255,255,0.14)',
                  borderColor: active ? '#fff' : 'rgba(255,255,255,0.2)',
                },
              ]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? ThemeA.ink : '#fff' }}>
                {a.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.hint}>이미지를 드래그·핀치해서 맞추고, 꼭짓점으로 영역을 조절하세요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingVertical: 12, paddingBottom: 24, gap: 10, backgroundColor: 'rgba(0,0,0,0.6)' },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  hint: { color: 'rgba(255,255,255,0.6)', fontSize: 11, textAlign: 'center' },
});
