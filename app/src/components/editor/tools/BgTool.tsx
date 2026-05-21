import React from 'react';
import { Pressable, ScrollView, Text } from 'react-native';

import { BG_COLORS } from '@/components/editor/editorConstants';
import { ThemeA } from '@/constants/theme';

import { toolStyles } from './toolStyles';

export function BgTool({ onBg }: { onBg: (c: string) => void }) {
  return (
    <>
      <Text style={toolStyles.label}>배경</Text>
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
