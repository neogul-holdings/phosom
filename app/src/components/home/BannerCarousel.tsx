// Horizontal-pagining carousel of BannerHero cards.
//
// The home hero used to render only `banners[0]`; switching to a
// carousel surfaces every active banner the operations team has
// curated, in priority order. Each item is a full-width hero card
// (BannerHero), `pagingEnabled` snaps one banner per swipe, and the
// dot row below hints at how many banners exist + which is current.
//
// `onMomentumScrollEnd` is the cheapest "I finished swiping" signal
// FlatList exposes — using offsetX / itemWidth is precise enough
// because every item is the screen width.

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { Banner } from '@/online';
import { Spacing, ThemeA } from '@/constants/theme';

import { BannerHero } from './BannerHero';

const TAG = '[phosom:banner]';

type Props = {
  banners: Banner[];
};

export function BannerCarousel({ banners }: Props) {
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const lastLoggedIndex = useRef(0);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const idx = Math.round(offsetX / Math.max(width, 1));
      const clamped = Math.max(0, Math.min(banners.length - 1, idx));
      setActiveIndex(clamped);
      if (lastLoggedIndex.current !== clamped) {
        lastLoggedIndex.current = clamped;
        const id = banners[clamped]?.id;
        console.log(`${TAG} carousel snap idx=${clamped} id=${id ?? '?'}`);
      }
    },
    [width, banners],
  );

  const keyExtractor = useCallback((b: Banner) => String(b.id), []);
  const renderItem = useCallback(
    ({ item }: { item: Banner }) => (
      <View style={{ width }}>
        <BannerHero banner={item} />
      </View>
    ),
    [width],
  );
  const dots = useMemo(
    () =>
      banners.map((b, i) => (
        <View
          key={b.id}
          style={[
            styles.dot,
            i === activeIndex ? styles.dotActive : styles.dotInactive,
          ]}
        />
      )),
    [banners, activeIndex],
  );

  if (banners.length === 0) return null;
  // Single banner: skip the FlatList overhead and just render the
  // card directly. Avoids the brief layout flicker some FlatList
  // implementations show before measuring.
  if (banners.length === 1) {
    return <BannerHero banner={banners[0]} />;
  }

  return (
    <View style={styles.wrap}>
      <FlatList
        data={banners}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumScrollEnd}
      />
      <View style={styles.dotsRow}>{dots}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingBottom: Spacing.three,
  },
  dotsRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 6,
    paddingTop: 2,
    paddingBottom: Spacing.three,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 18,
    backgroundColor: ThemeA.ink,
  },
  dotInactive: {
    width: 6,
    backgroundColor: ThemeA.line,
  },
});
