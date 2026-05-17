import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnlineStatus } from '@/online';
import { EditorPickCard } from '@/components/explore/EditorPickCard';
import { ExploreCategoryChips } from '@/components/explore/ExploreCategoryChips';
import { ExploreFramesGrid } from '@/components/explore/ExploreFramesGrid';
import { ExploreOfflinePlaceholder } from '@/components/explore/ExploreOfflinePlaceholder';
import { ExploreSearchBar } from '@/components/explore/ExploreSearchBar';
import { ExploreSortDropdown } from '@/components/explore/ExploreSortDropdown';
import { ExploreStickersGrid } from '@/components/explore/ExploreStickersGrid';
import { MainTabButton } from '@/components/explore/MainTabButton';
import { useExploreEditorPicks } from '@/components/explore/hooks/useExploreEditorPicks';
import { useExploreFilters } from '@/components/explore/hooks/useExploreFilters';
import { useExploreGrid } from '@/components/explore/hooks/useExploreGrid';
import { Icon } from '@/components/Icon';
import { Spacing, ThemeA } from '@/constants/theme';
import { openAssetDetail } from '@/lib/navigation/openAssetDetail';
import { openFrameDetail } from '@/lib/navigation/openFrameDetail';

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
    frameGrid,
    assetGrid,
    activeGrid,
    onScroll,
  } = useExploreGrid({ mainTab, mode, sortMode, online });

  const picks = useExploreEditorPicks({ mainTab, online });

  // 탭 재진입 시 활성 그리드를 catchup. mypage의 useFocusEffect와
  // 같은 흐름으로, 다른 화면에서 만든 변경이 stale로 남지 않게 한다.
  //
  // Callback identity rule: activeGrid는 매 렌더마다 새 reference가
  // 될 수 있으므로 deps에 직접 두면 fetch가 끝날 때마다 effect가 재발동
  // 되어 무한 루프가 된다. ref로 mirror해 effect는 online/mainTab flip에만
  // 반응하게 한다 (useMyPageData의 패턴과 동일).
  const activeGridRef = useRef(activeGrid);
  useEffect(() => {
    activeGridRef.current = activeGrid;
  });
  useFocusEffect(
    useCallback(() => {
      if (!online) return;
      activeGridRef.current.refresh();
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
              <EditorPickCard
                key={p.id}
                frame={p}
                index={i}
                onPress={() =>
                  openFrameDetail({ presetId: p.id, likedByMe: p.likedByMe })
                }
              />
            ))}
          </ScrollView>
        </View>
      )}

      {isFiltered && !activeGrid.initialLoading && activeGrid.items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>검색 결과가 없어요</Text>
        </View>
      ) : mainTab === 'frames' ? (
        <ExploreFramesGrid
          items={frameGrid.items}
          onOpen={(f) => openFrameDetail({ presetId: f.id, likedByMe: f.likedByMe })}
          initialLoading={frameGrid.initialLoading}
          loadingMore={frameGrid.loadingMore}
        />
      ) : (
        <ExploreStickersGrid
          items={assetGrid.items}
          onOpen={(a) => openAssetDetail({ assetId: a.id, likedByMe: a.likedByMe })}
          initialLoading={assetGrid.initialLoading}
          loadingMore={assetGrid.loadingMore}
        />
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
