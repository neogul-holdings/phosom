// Full-catalog sticker browser. Opens as a bottom sheet over the
// editor and lists every PUBLIC asset on the main server, with an
// optional keyword filter. Selection downloads the asset bytes,
// ingests them into the local AssetStore, and forwards the resolved
// file URI back through the same `addSticker` callback used by the
// inline rail in StickerTool.
//
// Catalog state (paging, search, debounce, stale-response guards)
// lives in useStickerCatalog. This file only owns the bottom-sheet
// chrome and the picked-asset download leg.

import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { downloadAndIngestAsset, type AssetItem } from '@/online';

import { useStickerCatalog } from './hooks/useStickerCatalog';
import { StickerSearchBar } from './StickerSearchBar';
import { StickerTile } from './StickerTile';

const TAG = '[phosom:stickers]';
const COLUMNS = 4;

type Props = {
  visible: boolean;
  onClose: () => void;
  onPicked: (uri: string) => void;
};

export function StickerBrowserSheet({ visible, onClose, onPicked }: Props) {
  const insets = useSafeAreaInsets();
  const catalog = useStickerCatalog({ enabled: visible });
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handlePick = useCallback(
    async (asset: AssetItem) => {
      if (downloadingId) return;
      setDownloadingId(asset.id);
      try {
        const ingested = await downloadAndIngestAsset(asset.imageUrl);
        onPicked(ingested.uri);
        onClose();
      } catch (e) {
        console.warn(`${TAG} download failed id=${asset.id}`, e);
        catalog.setError('스티커를 가져오지 못했어요. 다시 시도해 주세요.');
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, onClose, onPicked, catalog],
  );

  const renderItem = useCallback(
    ({ item }: { item: AssetItem }) => (
      <StickerTile item={item} busy={downloadingId === item.id} onPick={handlePick} />
    ),
    [downloadingId, handlePick],
  );

  // Keep a stable key extractor so the list doesn't unmount tiles when
  // appending pages.
  const keyExtractor = useCallback((it: AssetItem) => it.id, []);

  const emptyState = useMemo(() => {
    if (catalog.loading) return null;
    if (catalog.error) {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{catalog.error}</Text>
        </View>
      );
    }
    const isSearch = catalog.query.trim().length > 0;
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          {isSearch ? '검색 결과가 없어요' : '아직 등록된 스티커가 없어요'}
        </Text>
      </View>
    );
  }, [catalog.error, catalog.loading, catalog.query]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 },
          ]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} accessibilityLabel="닫기" hitSlop={10}>
              <Icon name="close" size={20} color={ThemeA.ink} />
            </Pressable>
            <Text style={styles.headerTitle}>스티커 둘러보기</Text>
            <View style={{ width: 20 }} />
          </View>

          <StickerSearchBar value={catalog.query} onChange={catalog.setQuery} />

          <FlatList
            data={catalog.items}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            numColumns={COLUMNS}
            columnWrapperStyle={{ gap: 8 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: Spacing.four, paddingBottom: 24 }}
            onEndReached={catalog.handleEndReached}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={emptyState}
            ListFooterComponent={
              catalog.loading && catalog.items.length > 0 ? (
                <View style={{ paddingVertical: 16 }}>
                  <ActivityIndicator color={ThemeA.muted} />
                </View>
              ) : null
            }
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '85%',
    backgroundColor: ThemeA.bg,
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
  },
  header: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: ThemeA.ink,
  },
  empty: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: ThemeA.muted,
  },
});
