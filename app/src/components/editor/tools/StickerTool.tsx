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
  // Bundled stickers ship with a custom extension so they get a real
  // file:// URI from Asset.downloadAsync. We resolve them on mount and
  // use the result for both display and the "add to canvas" press.
  const [bundledUris, setBundledUris] = useState<Record<string, string>>({});

  const reload = useCallback(() => {
    listUserStickers()
      .then(setUserStickers)
      .catch((err) => console.warn('StickerTool: list failed', err));
  }, []);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      STICKER_ASSETS.map(async (s) => [s.id, await stickerUri(s.module)] as const),
    )
      .then((pairs) => {
        if (!cancelled) setBundledUris(Object.fromEntries(pairs));
      })
      .catch((err) => console.warn('StickerTool: resolve bundled failed', err));
    return () => {
      cancelled = true;
    };
  }, []);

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

        {STICKER_ASSETS.map((s) => {
          const uri = bundledUris[s.id];
          return (
            <Pressable
              key={s.id}
              onPress={uri ? () => onAddSticker(uri) : undefined}
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                backgroundColor: ThemeA.card,
                borderWidth: 1,
                borderColor: ThemeA.line,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: uri ? 1 : 0.4,
              }}>
              {uri ? (
                <Image source={{ uri }} style={{ width: 34, height: 34 }} contentFit="contain" />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}
