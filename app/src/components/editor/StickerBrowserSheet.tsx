// Full-catalog sticker browser. Opens as a bottom sheet over the
// editor and lists every PUBLIC asset on the main server, with an
// optional keyword filter. Selection downloads the asset bytes,
// ingests them into the local AssetStore, and forwards the resolved
// file URI back through the same `addSticker` callback used by the
// inline rail in StickerTool.
//
// Pagination is forward-only: the backend exposes Slice<AssetResponse>
// with a `hasNext` flag, so we accumulate pages on scroll-end. The
// search input debounces server hits — typing into the field doesn't
// fire a request on every keystroke.

import { Image as ExpoImage } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import {
  downloadAndIngestAsset,
  listAssets,
  searchAssets,
  type AssetItem,
} from '@/online';

const TAG = '[phosom:stickers]';
const PAGE_SIZE = 30;
// Long enough that "burger" doesn't fire requests for "b", "bu",
// "bur"; short enough to feel responsive.
const DEBOUNCE_MS = 350;
const COLUMNS = 4;

type Props = {
  visible: boolean;
  onClose: () => void;
  onPicked: (uri: string) => void;
};

type Mode = { kind: 'list' } | { kind: 'search'; keyword: string };

export function StickerBrowserSheet({ visible, onClose, onPicked }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AssetItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Latest mode that produced the current items. Tracked through a ref
  // so concurrent loadMore calls (the user scrolls fast while the
  // debounce is firing) reject responses for stale modes.
  const modeRef = useRef<Mode>({ kind: 'list' });
  // Set true after the visible-open effect kicks off the initial list
  // fetch. The query→'' debounce effect that runs on the next tick
  // would otherwise duplicate that request — this flag tells it to
  // skip exactly one cycle.
  const skipNextQueryEffectRef = useRef(false);

  const fetchPage = useCallback(
    async (mode: Mode, pageNum: number): Promise<void> => {
      if (mode.kind === 'search' && !mode.keyword.trim()) {
        // Backend rejects blank keywords with 400; stay quiet on the
        // empty-search transition until the user types or clears.
        setItems([]);
        setPage(0);
        setHasMore(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res =
          mode.kind === 'search'
            ? await searchAssets({ keyword: mode.keyword.trim(), page: pageNum, size: PAGE_SIZE })
            : await listAssets({ page: pageNum, size: PAGE_SIZE });
        // Stale-response guard: only commit if the mode didn't shift
        // between request issue and response arrival.
        if (
          modeRef.current.kind !== mode.kind ||
          (mode.kind === 'search' &&
            modeRef.current.kind === 'search' &&
            modeRef.current.keyword !== mode.keyword)
        ) {
          return;
        }
        setItems((prev) => (pageNum === 0 ? res.items : [...prev, ...res.items]));
        setPage(res.page);
        setHasMore(res.hasMore);
      } catch (e) {
        console.warn(`${TAG} fetch failed mode=${mode.kind} page=${pageNum}`, e);
        setError('스티커를 불러오지 못했어요.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Reset everything when the sheet opens — feels weirder to land on
  // a stale list/scroll position than to wait one quick fetch.
  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setItems([]);
    setPage(0);
    setHasMore(false);
    setError(null);
    setDownloadingId(null);
    modeRef.current = { kind: 'list' };
    skipNextQueryEffectRef.current = true;
    void fetchPage({ kind: 'list' }, 0);
  }, [visible, fetchPage]);

  // Debounced re-fetch as the keyword changes. Skip while the sheet
  // isn't visible to avoid background traffic.
  useEffect(() => {
    if (!visible) return;
    if (skipNextQueryEffectRef.current) {
      skipNextQueryEffectRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      const trimmed = query.trim();
      const mode: Mode = trimmed ? { kind: 'search', keyword: trimmed } : { kind: 'list' };
      modeRef.current = mode;
      setItems([]);
      setPage(0);
      setHasMore(false);
      void fetchPage(mode, 0);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, visible, fetchPage]);

  const handleEndReached = useCallback(() => {
    if (loading || !hasMore) return;
    void fetchPage(modeRef.current, page + 1);
  }, [fetchPage, hasMore, loading, page]);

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
        setError('스티커를 가져오지 못했어요. 다시 시도해 주세요.');
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, onClose, onPicked],
  );

  const renderItem = useCallback(
    ({ item }: { item: AssetItem }) => {
      const busy = downloadingId === item.id;
      return (
        <Pressable
          onPress={() => handlePick(item)}
          disabled={busy}
          style={[styles.tile, busy && { opacity: 0.5 }]}>
          {busy ? (
            <ActivityIndicator color={ThemeA.muted} />
          ) : (
            <ExpoImage
              source={{ uri: item.imageUrl }}
              style={styles.tileImg}
              contentFit="contain"
              transition={120}
            />
          )}
        </Pressable>
      );
    },
    [downloadingId, handlePick],
  );

  // Keep a stable key extractor so the list doesn't unmount tiles when
  // appending pages.
  const keyExtractor = useCallback((it: AssetItem) => it.id, []);

  const emptyState = useMemo(() => {
    if (loading) return null;
    if (error) {
      return (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      );
    }
    const isSearch = query.trim().length > 0;
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          {isSearch ? '검색 결과가 없어요' : '아직 등록된 스티커가 없어요'}
        </Text>
      </View>
    );
  }, [error, loading, query]);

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

          <View style={styles.searchBox}>
            <Icon name="search" size={16} color={ThemeA.ink2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="제목 또는 제작자 검색"
              placeholderTextColor={ThemeA.muted}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Icon name="close" size={14} color={ThemeA.muted} />
              </Pressable>
            ) : null}
          </View>

          <FlatList
            data={items}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            numColumns={COLUMNS}
            columnWrapperStyle={{ gap: 8 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: Spacing.four, paddingBottom: 24 }}
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={emptyState}
            ListFooterComponent={
              loading && items.length > 0 ? (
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
  searchBox: {
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.four,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: ThemeA.ink,
    padding: 0,
  },
  tile: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tileImg: {
    width: '85%',
    height: '85%',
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
