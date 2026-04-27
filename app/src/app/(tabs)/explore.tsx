import { Image as ExpoImage } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toFrameSummary } from '@/api/adapters';
import { FrameSort, listFrames } from '@/api/frames';
import { FrameSummary } from '@/api/mockApi';
import { Icon } from '@/components/Icon';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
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
  const [grid, setGrid] = useState<FrameSummary[]>([]);

  useFocusEffect(
    useCallback(() => {
      // Refetch on focus so server-side changes (new uploads, deletions)
      // are reflected when the user returns from detail.
      // Category chips currently only drive sort order — the server
      // doesn't filter by category yet, so layout-style chips
      // ('폴라로이드', '3컷' etc.) fall through to the default feed.
      // When a category field lands server-side, add it here.
      const sort: FrameSort = cat === '인기' ? 'popular' : 'newest';
      let cancelled = false;
      listFrames({ size: 10, sort: 'popular' })
        .then((p) => {
          if (!cancelled) setPicks(p.items.map(toFrameSummary));
        })
        .catch((err) => console.warn('explore: picks failed', err));
      listFrames({ size: 30, sort })
        .then((p) => {
          if (!cancelled) setGrid(p.items.map(toFrameSummary));
        })
        .catch((err) => console.warn('explore: grid failed', err));
      return () => {
        cancelled = true;
      };
    }, [cat]),
  );

  // Split into two columns, keeping `tall` items in their natural position.
  const columns = useMemo(() => {
    const left: FrameSummary[] = [];
    const right: FrameSummary[] = [];
    let leftHeight = 0;
    let rightHeight = 0;
    for (const f of grid) {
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
  }, [grid]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: Spacing.eight + 40 }}
      showsVerticalScrollIndicator={false}>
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

      {/* Featured */}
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
            <Pressable key={p.id} style={{ width: 120 }} onPress={() => openFrame(p)}>
              {p.thumbnail ? (
                <ExpoImage
                  source={p.thumbnail}
                  style={{ width: 120, height: 160, borderRadius: Radii.lg }}
                  contentFit="cover"
                />
              ) : (
                <PhotoPlaceholder w={120} h={160} tone={p.tone} radius={Radii.lg} label={`pick-${i + 1}`} />
              )}
              <Text style={styles.pickTitle}>{p.title}</Text>
              <Text style={styles.pickAuthor}>{p.author}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Masonry grid */}
      <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
        {columns.map((col, ci) => (
          <View key={ci} style={{ flex: 1, gap: 10 }}>
            {col.map((f) => (
              <GridCard key={f.id} frame={f} />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function GridCard({ frame }: { frame: FrameSummary }) {
  const h = frame.tall ? 280 : 170;
  return (
    <Pressable style={styles.card} onPress={() => openFrame(frame)}>
      {frame.thumbnail ? (
        <ExpoImage
          source={frame.thumbnail}
          style={{ width: '100%', height: h }}
          contentFit="cover"
        />
      ) : (
        <PhotoPlaceholder
          w="100%"
          h={h}
          tone={frame.tone}
          radius={0}
          label={frame.layout}
        />
      )}
      <View style={{ padding: 10 }}>
        <Text style={styles.cardTitle}>{frame.title}</Text>
        {frame.author ? (
          <Text style={styles.cardAuthor} numberOfLines={1}>{frame.author}</Text>
        ) : null}
        <Text style={styles.cardMeta}>♡ {frame.likes}</Text>
      </View>
    </Pressable>
  );
}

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
  pickTitle: { fontSize: 12, fontWeight: '700', color: ThemeA.ink, marginTop: 6 },
  pickAuthor: { fontSize: 11, color: ThemeA.ink2 },
  card: {
    backgroundColor: ThemeA.card,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  cardTitle: { fontSize: 12, fontWeight: '700', color: ThemeA.ink },
  cardAuthor: { fontSize: 11, color: ThemeA.ink2, marginTop: 2 },
  cardMeta: { fontSize: 10, color: ThemeA.ink2, marginTop: 2 },
});
