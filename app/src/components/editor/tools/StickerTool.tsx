import { Image } from 'expo-image';
import React from 'react';
import { Pressable, ScrollView, Text } from 'react-native';

import { ThemeA } from '@/constants/theme';
import { STICKER_ASSETS, stickerUri } from '@/lib/stickerAssets';

import { toolStyles } from './toolStyles';

export function StickerTool({ onAddSticker }: { onAddSticker: (uri: string) => void }) {
  return (
    <>
      <Text style={toolStyles.label}>스티커</Text>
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
