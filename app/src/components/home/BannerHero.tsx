// Home-screen banner hero. Shows the highest-priority active banner
// from the main server's `/api/v1/banners` curation. Press opens the
// banner's `linkUrl` — `expo-linking` handles https URLs (in-app
// browser / system browser per OS) as well as deep links like
// `phosom://frames/<shareId>`, so this component doesn't branch on
// scheme.
//
// Multi-banner carousel is intentionally skipped for now; the
// operations team confirmed a single banner UX is fine for launch
// (MIGRATION/migration-checklist.md Phase 4 calls out multi-banner
// as a follow-up).

import { Image as ExpoImage } from 'expo-image';
import * as Linking from 'expo-linking';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Banner } from '@/online';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

const TAG = '[phosom:banner]';

type Props = {
  banner: Banner;
};

export function BannerHero({ banner }: Props) {
  // Always fire the press handler so logcat captures every tap; the
  // empty-linkUrl case branches inside instead of disabling the
  // Pressable. Disabling silently was masking the operations team's
  // banner-without-link rows during debugging.
  const handlePress = async () => {
    if (!banner.linkUrl) {
      console.log(`${TAG} press id=${banner.id} (no linkUrl — skipping openURL)`);
      return;
    }
    console.log(`${TAG} press id=${banner.id} → ${banner.linkUrl}`);
    try {
      // canOpenURL surfaces a "no handler installed" case (custom
      // schemes without a registered app, malformed URLs); without
      // this check Linking just rejects with a generic error.
      const canOpen = await Linking.canOpenURL(banner.linkUrl);
      if (!canOpen) {
        console.warn(
          `${TAG} canOpenURL=false id=${banner.id} linkUrl=${banner.linkUrl}`,
        );
        return;
      }
      await Linking.openURL(banner.linkUrl);
    } catch (e) {
      console.warn(`${TAG} openURL failed id=${banner.id}`, e);
    }
  };

  return (
    <View style={{ paddingHorizontal: Spacing.five, paddingBottom: Spacing.six }}>
      <Pressable onPress={handlePress}>
        <View style={styles.hero}>
          <ExpoImage
            source={banner.imageUrl}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 180,
    borderRadius: Radii.xxl,
    overflow: 'hidden',
    backgroundColor: ThemeA.peach,
    shadowColor: ThemeA.peachDeep,
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
});
