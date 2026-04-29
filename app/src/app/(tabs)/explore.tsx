import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FrameSummary } from '@/api/mockApi';
import {
  listFrames,
  probeOnline,
  toFrameSummary,
  useInfiniteFrames,
  useOnlineStatus,
  type FrameSort,
} from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreGridCard } from '@/components/explore/ExploreGridCard';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const CATS = ['전체', '인기', '최신', '폴라로이드', '3컷', '2컷', '밈', '카드형'];

function openFrame(frame: { presetId?: string }) {
  if (!frame.presetId) return;
  router.push({ pathname: '/frame-detail', params: { presetId: frame.presetId } });
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [cat, setCat] = useState('전체');
  const [picks, setPicks] = useState<FrameSummary[]>([]);
  const online = useOnlineStatus();

  // Category chips currently only drive sort order — the server doesn't
  // filter by category yet, so layout-style chips ('폴라로이드', '3컷'
  // etc.) fall through to the default feed. When a category field
  // lands server-side, branch on `cat` here too.
  const sort: FrameSort = cat === '인기' ? 'popular' : 'newest';
  const grid = useInfiniteFrames({ sort, pageSize: 20, enabled: online });

  // Editor picks are a small curated set — fetched once per focus, not paginated.
  useFocusEffect(
    useCallback(() => {
      if (!online) {
        setPicks([]);
        return;
      }
      let cancelled = false;
      listFrames({ size: 10, sort: 'popular' })
        .then((p) => {
          if (!cancelled) setPicks(p.items.map(toFrameSummary));
        })
        .catch((err) => console.warn('explore: picks failed', err));
      return () => {
        cancelled = true;
      };
    }, [online]),
  );

  // Distribute incoming items into two masonry columns, keeping `tall`
  // items in their natural position. Recomputed only when the underlying
  // list changes.
  const columns = useMemo(() => {
    const summaries = grid.items.map(toFrameSummary);
    const left: FrameSummary[] = [];
    const right: FrameSummary[] = [];
    let leftHeight = 0;
    let rightHeight = 0;
    for (const f of summaries) {
      const h = f.tall ? 280 : 170;
      if (leftHeight <= rightHeight) {
        left.push(f);
        leftHeight += h;
      } else {
        right.push(f);
        rightHeight += h;
      }
    }
    return [left, right];
  }, [grid.items]);

  // Explore is fundamentally about discovering other people's frames —
  // there's nothing meaningful to surface offline. Replace the screen
  // body with a clear placeholder so users aren't stuck staring at an
  // empty grid wondering why nothing loads.
  if (!online) {
    return <ExploreOfflinePlaceholder insetsTop={insets.top} />;
  }

  // FlatList drives onEndReached / RefreshControl with a single-item
  // dataset — the actual content lives in renderItem. Using a list is
  // overkill for one synthetic row but it gives us free pull-to-refresh
  // wiring and matches the home screen pattern.
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 4,
        paddingBottom: Spacing.eight + 40,
      }}
      showsVerticalScrollIndicator={false}
      data={[null]}
      keyExtractor={() => 'explore-grid'}
      onEndReachedThreshold={0.6}
      onEndReached={grid.loadMore}
      refreshControl={
        <RefreshControl refreshing={grid.refreshing} onRefresh={grid.refresh} />
      }
      ListHeaderComponent={
        <>
          <View style={{ paddingHorizontal: Spacing.five, paddingTop: Spacing.four }}>
            <Text style={styles.title}>탐색</Text>
            <View style={styles.search}>
              <Icon name="search" size={18} color={ThemeA.muted} />
              <Text style={styles.searchPlaceholder}>프레임, 태그 검색</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingHorizontal: Spacing.five, paddingTop: Spacing.three }}
            style={{ marginBottom: Spacing.four }}>
            {CATS.map((c) => {
              const active = cat === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => setCat(c)}
                  style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}>
                  <Text style={[styles.chipText, { color: active ? ThemeA.bg : ThemeA.ink }]}>{c}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Icon name="sparkle" size={14} color={ThemeA.peachDeep} />
              <Text style={styles.sectionCaption}>이번 주 에디터 픽</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingRight: Spacing.five }}>
              {picks.map((p, i) => (
                <EditorPickCard key={p.id} frame={p} index={i} onPress={() => openFrame(p)} />
              ))}
            </ScrollView>
          </View>
        </>
      }
      renderItem={() => (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {columns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((f) => (
                <ExploreGridCard key={f.id} frame={f} onPress={() => openFrame(f)} />
              ))}
            </View>
          ))}
        </View>
      )}
      ListFooterComponent={
        grid.loadingMore ? (
          <View style={{ paddingVertical: Spacing.five }}>
            <ActivityIndicator color={ThemeA.accent} />
          </View>
        ) : null
      }
    />
  );
}

function ExploreOfflinePlaceholder({ insetsTop }: { insetsTop: number }) {
  const [busy, setBusy] = useState(false);
  const onRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await probeOnline();
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[placeholderStyles.root, { paddingTop: insetsTop + 4 }]}>
      <View style={placeholderStyles.content}>
        <Icon name="search" size={28} color={ThemeA.muted} />
        <Text style={placeholderStyles.title}>오프라인이에요</Text>
        <Text style={placeholderStyles.body}>
          탐색은 다른 사람의 프레임을 모아 보여주는 곳이라{'\n'}
          연결되어야 콘텐츠를 가져올 수 있어요.
        </Text>
        <Pressable style={placeholderStyles.retry} onPress={onRetry} disabled={busy}>
          {busy ? (
            <ActivityIndicator color={ThemeA.ink} />
          ) : (
            <Text style={placeholderStyles.retryText}>다시 시도</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const placeholderStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 10, paddingHorizontal: Spacing.six },
  title: { fontSize: 18, fontWeight: '700', color: ThemeA.ink, marginTop: 8 },
  body: { fontSize: 13, color: ThemeA.ink2, textAlign: 'center', lineHeight: 19 },
  retry: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  retryText: { fontSize: 13, color: ThemeA.ink, fontWeight: '700' },
});

const styles = StyleSheet.create({
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: ThemeA.ink,
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ThemeA.line,
    backgroundColor: ThemeA.card,
  },
  searchPlaceholder: { fontSize: 14, color: ThemeA.muted },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipActive: { backgroundColor: ThemeA.ink },
  chipIdle: { backgroundColor: ThemeA.card, borderWidth: 1, borderColor: ThemeA.line },
  chipText: { fontSize: 13, fontWeight: '500' },
  sectionCaption: { fontSize: 13, color: ThemeA.ink2 },
});
