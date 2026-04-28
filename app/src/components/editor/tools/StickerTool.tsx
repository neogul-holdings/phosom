import { Image } from 'expo-image';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import { listUserStickers, type UserSticker } from '@/lib/assets/UserStickerStore';
import { STICKER_ASSETS, stickerUri } from '@/lib/stickerAssets';

import { toolStyles } from './toolStyles';

type Props = {
  onAddSticker: (uri: string) => void;
  onRequestNewSticker: () => void;
  onLongPressUserSticker?: (sticker: UserSticker) => void;
  /** Bumped by the parent when a new sticker is added so the rail refreshes. */
  refreshKey?: number;
};

export function StickerTool({
  onAddSticker,
  onRequestNewSticker,
  onLongPressUserSticker,
  refreshKey = 0,
}: Props) {
  const [userStickers, setUserStickers] = useState<UserSticker[]>([]);

  const reload = useCallback(() => {
    listUserStickers()
      .then(setUserStickers)
      .catch((err) => console.warn('StickerTool: list failed', err));
  }, []);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  return (
    <>
      <Text style={toolStyles.label}>스티커</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}>
        <Pressable
          onPress={onRequestNewSticker}
          accessibilityLabel="스티커 추가"
          style={{
            width: 46,
            height: 46,
            borderRadius: 12,
            backgroundColor: ThemeA.bg2,
            borderWidth: 1,
            borderColor: ThemeA.line,
            borderStyle: 'dashed',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="plus" size={20} color={ThemeA.ink2} />
        </Pressable>

        {userStickers.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => onAddSticker(s.uri)}
            onLongPress={onLongPressUserSticker ? () => onLongPressUserSticker(s) : undefined}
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
            <Image source={{ uri: s.uri }} style={{ width: 34, height: 34 }} contentFit="contain" />
          </Pressable>
        ))}

        <View
          style={{
            width: 1,
            height: 32,
            backgroundColor: ThemeA.line,
            alignSelf: 'center',
            marginHorizontal: 4,
          }}
        />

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
