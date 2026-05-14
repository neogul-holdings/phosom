// Small navigation helpers that paper over expo-router edge cases.
//
// Inbound deep links (e.g. `https://phosom.me/frames/<id>` →
// /frame-detail via the [id].tsx redirect) start with an empty back
// stack — calling `router.back()` is a silent no-op in that case.
// Code that always wants the user to land *somewhere* should use
// `goBackOrHome` instead so the chevron / "돌아가기" buttons keep
// working on cold-start deep-link entries.

import { router } from 'expo-router';

export function goBackOrHome(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/(tabs)');
  }
}
