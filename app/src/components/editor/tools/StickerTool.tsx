import { Image } from 'expo-image';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import {
  attachIngestedBytesToUserSticker,
  listUserStickers,
  type UserSticker,
} from '@/lib/assets/UserStickerStore';
import { filenameOf, hashOfAssetSource } from '@/lib/assetSource';
import {
  downloadAndIngestAsset,
  listAssets,
  withOfflineFallback,
  type AssetItem,
} from '@/online';

import { toolStyles } from './toolStyles';

const TAG = '[phosom:stickers]';
// Inline preview row size — only the first page so the rail stays
// scannable. The full catalog is reachable through the "둘러보기"
// entry which opens StickerBrowserSheet.
const INLINE_PAGE_SIZE = 12;

type Props = {
  onAddSticker: (uri: string) => void;
  onRequestNewSticker: () => void;
  onLongPressUserSticker?: (sticker: UserSticker) => void;
  /** Open the full-catalog browser modal. */
  onOpenBrowser: () => void;
  /** Bumped by the parent when a new sticker is added so the rail refreshes. */
  refreshKey?: number;
};

export function StickerTool({
  onAddSticker,
  onRequestNewSticker,
  onLongPressUserSticker,
  onOpenBrowser,
  refreshKey = 0,
}: Props) {
  const [userStickers, setUserStickers] = useState<UserSticker[]>([]);
  const [serverAssets, setServerAssets] = useState<AssetItem[]>([]);
  const [serverLoading, setServerLoading] = useState(false);
  const [serverOffline, setServerOffline] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const reloadUser = useCallback(() => {
    listUserStickers()
      .then(setUserStickers)
      .catch((err) => console.warn('StickerTool: list failed', err));
  }, []);

  useEffect(() => {
    reloadUser();
  }, [reloadUser, refreshKey]);

  // Inline preview from the first page of /assets. We hand back null on
  // transport failure so the rail still renders the user's own stickers
  // and the "둘러보기" entry; the offline state toggles a small notice
  // instead of an error toast.
  useEffect(() => {
    let cancelled = false;
    setServerLoading(true);
    setServerOffline(false);
    withOfflineFallback(
      () => listAssets({ page: 0, size: INLINE_PAGE_SIZE }),
      null,
    )
      .then((page) => {
        if (cancelled) return;
        if (!page) {
          setServerOffline(true);
          setServerAssets([]);
        } else {
          setServerAssets(page.items);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn(`${TAG} inline list failed`, err);
        setServerAssets([]);
      })
      .finally(() => {
        if (!cancelled) setServerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePickServerAsset = useCallback(
    async (asset: AssetItem) => {
      if (downloadingId) return;
      setDownloadingId(asset.id);
      try {
        const ingested = await downloadAndIngestAsset(asset.imageUrl);
        onAddSticker(ingested.uri);
      } catch (e) {
        console.warn(`${TAG} download failed id=${asset.id}`, e);
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, onAddSticker],
  );

  // User sticker tap. Local-only rows (asset_hash set) hand the cached
  // file URI straight to addSticker. Remote-synced rows whose bytes
  // haven't been ingested yet (post-reinstall) download + ingest first
  // so the canvas op references a stable content-addressed source
  // instead of a remote CDN URL that breaks offline.
  const handlePickUserSticker = useCallback(
    async (sticker: UserSticker) => {
      if (sticker.source) {
        onAddSticker(sticker.uri);
        return;
      }
      if (!sticker.imageUrl) return;
      if (downloadingId === sticker.id) return;
      setDownloadingId(sticker.id);
      try {
        const ingested = await downloadAndIngestAsset(sticker.imageUrl);
        const hash = hashOfAssetSource(ingested.source);
        const ext = filenameOf(ingested.source).split('.').pop() ?? 'png';
        if (hash) {
          await attachIngestedBytesToUserSticker({
            localId: sticker.id,
            hash,
            ext,
          });
        }
        onAddSticker(ingested.uri);
      } catch (e) {
        console.warn(`${TAG} user sticker ingest failed id=${sticker.id}`, e);
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, onAddSticker],
  );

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

        {userStickers.map((s) => {
          const busy = downloadingId === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => handlePickUserSticker(s)}
              onLongPress={onLongPressUserSticker ? () => onLongPressUserSticker(s) : undefined}
              disabled={busy}
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                backgroundColor: ThemeA.card,
                borderWidth: 1,
                borderColor: ThemeA.line,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: busy ? 0.5 : 1,
              }}>
              {busy ? (
                <ActivityIndicator color={ThemeA.muted} size="small" />
              ) : (
                <Image
                  source={{ uri: s.uri }}
                  style={{ width: 34, height: 34 }}
                  contentFit="contain"
                />
              )}
            </Pressable>
          );
        })}

        <View
          style={{
            width: 1,
            height: 32,
            backgroundColor: ThemeA.line,
            alignSelf: 'center',
            marginHorizontal: 4,
          }}
        />

        {serverLoading && serverAssets.length === 0 ? (
          <View
            style={{
              width: 46,
              height: 46,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <ActivityIndicator color={ThemeA.muted} size="small" />
          </View>
        ) : null}

        {serverAssets.map((a) => {
          const busy = downloadingId === a.id;
          return (
            <Pressable
              key={`server-${a.id}`}
              onPress={() => handlePickServerAsset(a)}
              disabled={busy}
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                backgroundColor: ThemeA.card,
                borderWidth: 1,
                borderColor: ThemeA.line,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: busy ? 0.5 : 1,
              }}>
              {busy ? (
                <ActivityIndicator color={ThemeA.muted} size="small" />
              ) : (
                <Image
                  source={{ uri: a.imageUrl }}
                  style={{ width: 34, height: 34 }}
                  contentFit="contain"
                />
              )}
            </Pressable>
          );
        })}

        {serverOffline ? (
          <View
            style={{
              paddingHorizontal: 12,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontSize: 11, color: ThemeA.muted }}>
              오프라인이라 스티커를{'\n'}불러올 수 없어요
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={onOpenBrowser}
            accessibilityLabel="스티커 더 보기"
            style={{
              paddingHorizontal: 12,
              height: 46,
              borderRadius: 12,
              backgroundColor: ThemeA.bg2,
              borderWidth: 1,
              borderColor: ThemeA.line,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 4,
            }}>
            <Icon name="search" size={14} color={ThemeA.ink2} />
            <Text style={{ fontSize: 12, color: ThemeA.ink2, fontWeight: '600' }}>둘러보기</Text>
          </Pressable>
        )}
      </ScrollView>
    </>
  );
}
