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
} from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreGridCard } from '@/components/explore/ExploreGridCard';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

// NOTE: A fake search bar and an 8-chip category strip used to live in
// the header here. The search row was a static View with no handler,
// and 6 of the 8 chips were imposters — only '인기' actually changed
// the query (popular vs newest sort), the rest fell through to the
// same default feed because the server has no category/tag filtering
// yet. Both were removed to stop misleading users. Restore once the
// search endpoint and tag schema land server-side; at that point
// re-introduce a real <TextInput> linked to a /search route and a
// chip strip whose categories are server-driven.

function openFrame(frame: { presetId?: string }) {
  if (!frame.presetId) return;
  router.push({ pathname: '/frame-detail', params: { presetId: frame.presetId } });
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const [picks, setPicks] = useState<FrameSummary[]>([]);
  const online = useOnlineStatus();

  const grid = useInfiniteFrames({ sort: 'popular', pageSize: 20, enabled: online });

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
          <View style={{ paddingHorizontal: Spacing.five, paddingTop: Spacing.four, paddingBottom: Spacing.four }}>
            <Text style={styles.title}>탐색</Text>
          </View>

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
  },
  sectionCaption: { fontSize: 13, color: ThemeA.ink2 },
});
