import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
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
  useOnlineStatus,
  type AssetItem,
} from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreCategoryChips } from '@/components/explore/ExploreCategoryChips';
import { ExploreGridCard } from '@/components/explore/ExploreGridCard';
import { ExploreSearchBar } from '@/components/explore/ExploreSearchBar';
import { ExploreSortDropdown } from '@/components/explore/ExploreSortDropdown';
import { useExploreFilters } from '@/components/explore/hooks/useExploreFilters';
import { useExploreGrid } from '@/components/explore/hooks/useExploreGrid';
import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';
import { openAssetDetail } from '@/lib/navigation/openAssetDetail';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

function openFrame(frame: { presetId?: string }, likedByMe?: boolean | null) {
  if (!frame.presetId) return;
  openFrameDetail({ presetId: frame.presetId, likedByMe });
}

function openAsset(asset: AssetItem) {
  openAssetDetail({ assetId: asset.id, likedByMe: asset.likedByMe });
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const online = useOnlineStatus();
  const {
    mainTab,
    handleMainTabChange,
    keyword,
    setKeyword,
    tag,
    setTag,
    sortMode,
    handleSortChange,
    mode,
    isFiltered,
  } = useExploreFilters();

  const {
    frameColumns,
    assetColumns,
    frameLikedById,
    assetById,
    activeGrid,
    onScroll,
  } = useExploreGrid({ mainTab, mode, sortMode, online });

  const [picks, setPicks] = useState<FrameSummary[]>([]);

  // Editor picks (small curated horizontal strip) is frames-only and
  // hidden in any filtered view. Same fetch as before.
  useFocusEffect(
    useCallback(() => {
      if (!online || mainTab !== 'frames') {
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
    }, [online, mainTab]),
  );

  if (!online) {
    return <ExploreOfflinePlaceholder insetsTop={insets.top} />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: ThemeA.bg }}
      contentContainerStyle={{
        paddingTop: insets.top + 4,
        paddingBottom: Spacing.eight + 40,
      }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={64}
      refreshControl={
        <RefreshControl
          refreshing={activeGrid.refreshing}
          onRefresh={activeGrid.refresh}
        />
      }
      keyboardShouldPersistTaps="handled">
      <View
        style={{
          paddingHorizontal: Spacing.five,
          paddingTop: Spacing.four,
          paddingBottom: Spacing.four,
        }}>
        <Text style={styles.title}>탐색</Text>
      </View>

      <View style={styles.mainTabsRow}>
        <MainTabButton
          label="프레임"
          icon="layers"
          active={mainTab === 'frames'}
          onPress={() => handleMainTabChange('frames')}
        />
        <MainTabButton
          label="스티커"
          icon="sticker"
          active={mainTab === 'assets'}
          onPress={() => handleMainTabChange('assets')}
        />
      </View>

      <View style={styles.searchRow}>
        <View style={{ flex: 1 }}>
          <ExploreSearchBar
            value={keyword}
            onChange={setKeyword}
            placeholder={
              mainTab === 'frames'
                ? '프레임 이름이나 제작자 검색...'
                : '스티커 이름이나 제작자 검색...'
            }
          />
        </View>
        <ExploreSortDropdown value={sortMode} onChange={handleSortChange} />
      </View>

      <View style={{ paddingBottom: Spacing.four }}>
        <ExploreCategoryChips selected={tag} onSelect={setTag} mode={mainTab} />
      </View>

      {mainTab === 'frames' && !isFiltered && (
        <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.five }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginBottom: 8,
            }}>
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
      )}

      {activeGrid.initialLoading ? (
        <View style={{ paddingTop: 40, alignItems: 'center' }}>
          <ActivityIndicator color={ThemeA.muted} />
        </View>
      ) : activeGrid.items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {isFiltered
              ? '검색 결과가 없어요'
              : mainTab === 'frames'
              ? '아직 표시할 프레임이 없어요'
              : '아직 표시할 스티커가 없어요'}
          </Text>
        </View>
      ) : mainTab === 'frames' ? (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {frameColumns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((f) => (
                <ExploreGridCard
                  key={f.id}
                  frame={f}
                  onPress={() =>
                    openFrame(
                      f,
                      f.presetId ? frameLikedById.get(f.presetId) ?? null : null,
                    )
                  }
                />
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingHorizontal: Spacing.five, flexDirection: 'row', gap: 10 }}>
          {assetColumns.map((col, ci) => (
            <View key={ci} style={{ flex: 1, gap: 10 }}>
              {col.map((s) => {
                const raw = assetById.get(s.id);
                if (!raw) return null;
                return (
                  <ExploreGridCard
                    key={s.id}
                    frame={s}
                    onPress={() => openAsset(raw)}
                    square
                  />
                );
              })}
            </View>
          ))}
        </View>
      )}

      {activeGrid.loadingMore && (
        <View style={{ paddingVertical: Spacing.five }}>
          <ActivityIndicator color={ThemeA.accent} />
        </View>
      )}
    </ScrollView>
  );
}

function MainTabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: 'layers' | 'sticker';
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.mainTabButton, active && styles.mainTabButtonActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}>
      <Icon name={icon} size={16} color={active ? ThemeA.ink : ThemeA.muted} />
      <Text style={[styles.mainTabLabel, active && styles.mainTabLabelActive]}>
        {label}
      </Text>
    </Pressable>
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
          탐색은 다른 사람의 프레임과 스티커를 모아 보여주는 곳이라{'\n'}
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
  mainTabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.three,
  },
  mainTabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  mainTabButtonActive: {
    backgroundColor: ThemeA.card,
    borderColor: ThemeA.accent,
  },
  mainTabLabel: { fontSize: 13, fontWeight: '700', color: ThemeA.muted },
  mainTabLabelActive: { color: ThemeA.ink },
  searchRow: {
    paddingHorizontal: Spacing.five,
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionCaption: { fontSize: 13, color: ThemeA.ink2 },
  empty: {
    paddingTop: 40,
    paddingHorizontal: Spacing.five,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: ThemeA.muted },
});
