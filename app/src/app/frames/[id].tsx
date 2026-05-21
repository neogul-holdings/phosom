// Inbound deep-link landing route. Maps `phosom.me/frames/<shareId>`
// (and the `phosom://frames/<shareId>` custom-scheme variant) to the
// canonical frame detail screen, which keys off `presetId` rather
// than path segments.
//
// We don't render frame-detail directly here because the URL shape
// the rest of the app uses for navigation is
// `/frame-detail?presetId=<id>` — keeping a single source of truth
// for that screen lets back-stack rewriting (e.g. share post-publish
// navigation) keep working without a second wrapper.

import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';

const TAG = '[phosom:deeplink]';

export default function FramesDeepLink() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  console.log(`${TAG} inbound /frames/${id ?? '<missing>'}`);
  if (!id) {
    return <Redirect href="/(tabs)" />;
  }
  return <Redirect href={{ pathname: '/frame-detail', params: { presetId: id } }} />;
}
