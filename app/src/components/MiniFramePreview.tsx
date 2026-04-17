import React from 'react';
import { View } from 'react-native';

import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { ThemeA, Tone } from '@/constants/theme';

type Props = { type: 'empty' | 'polaroid' | 'multi'; tone?: Tone };

export function MiniFramePreview({ type, tone = 'peach' }: Props) {
  if (type === 'empty') {
    return (
      <View
        style={{
          width: 52,
          height: 66,
          backgroundColor: '#fff',
          borderWidth: 2,
          borderStyle: 'dashed',
          borderColor: ThemeA.muted,
          borderRadius: 4,
        }}
      />
    );
  }
  if (type === 'polaroid') {
    return (
      <View
        style={{
          width: 52,
          height: 66,
          backgroundColor: '#fff',
          paddingTop: 4,
          paddingHorizontal: 4,
          paddingBottom: 14,
          borderRadius: 2,
        }}>
        <PhotoPlaceholder w="100%" h="100%" tone={tone} radius={1} />
      </View>
    );
  }
  // multi
  return (
    <View
      style={{
        width: 52,
        height: 66,
        backgroundColor: '#fff',
        padding: 4,
        borderRadius: 2,
        gap: 2,
      }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1 }}>
          <PhotoPlaceholder w="100%" h="100%" tone={tone} radius={1} />
        </View>
      ))}
    </View>
  );
}
