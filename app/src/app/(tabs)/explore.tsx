import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnlineStatus, type AssetItem } from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreCategoryChips } from '@/components/explore/ExploreCategoryChips';
import { ExploreOfflinePlaceholder } from '@/components/explore/ExploreOfflinePlaceholder';
import { ExploreSearchBar } from '@/components/explore/ExploreSearchBar';
import { ExploreSortDropdown } from '@/components/explore/ExploreSortDropdown';
import { MainTabButton } from '@/components/explore/MainTabButton';
import { useExploreEditorPicks } from '@/components/explore/hooks/useExploreEditorPicks';
import { useExploreFilters } from '@/components/explore/hooks/useExploreFilters';
import { useExploreGrid } from '@/components/explore/hooks/useExploreGrid';
import { Icon } from '@/components/Icon';
import { MediaCard } from '@/components/media/MediaCard';
import { PhotoPlaceholder } from '@/components/PhotoPlaceholder';
import { Spacing, ThemeA } from '@/constants/theme';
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

  const picks = useExploreEditorPicks({ mainTab, online });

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
              {col.map((f) => {
                const slotHeight = f.tall ? 280 : 170;
                return (
                  <MediaCard
                    key={f.id}
                    thumbnail={f.thumbnail}
                    height={slotHeight}
                    variant="card"
                    label={{ title: f.title, subtitle: f.author || undefined }}
                    fallback={
                      <PhotoPlaceholder
                        w="100%"
                        h={slotHeight}
                        tone={f.tone}
                        radius={0}
                        label={f.layout}
                      />
                    }
                    onPress={() =>
                      openFrame(
                        f,
                        f.presetId ? frameLikedById.get(f.presetId) ?? null : null,
                      )
                    }
                  />
                );
              })}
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
                  <MediaCard
                    key={s.id}
                    thumbnail={s.thumbnail}
                    aspectRatio={1}
                    contentFit="contain"
                    variant="card"
                    label={{ title: s.title, subtitle: s.author || undefined }}
                    fallback={
                      <PhotoPlaceholder
                        w="100%"
                        h={0}
                        tone={s.tone}
                        radius={0}
                        label={s.layout}
                      />
                    }
                    onPress={() => openAsset(raw)}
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
