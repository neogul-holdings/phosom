// Tracks the user's one-time decision about pre-downloading the full
// Korean font catalog. Persisted in SecureStore (matching
// PermissionConsent's pattern) so the editor only nudges once.
//
// Bump KEY when the catalog adds new fonts that an old "completed"
// decision would no longer cover — existing users will then see the
// updated prompt offering to fetch the new entries.

import * as SecureStore from 'expo-secure-store';

const KEY = 'phosom.fontPack.v1';

export type FontPackDecision = 'completed' | 'declined' | null;

export async function getFontPackDecision(): Promise<FontPackDecision> {
  try {
    const v = await SecureStore.getItemAsync(KEY);
    if (v === 'completed' || v === 'declined') return v;
    return null;
  } catch {
    return null;
  }
}

export async function setFontPackDecision(d: 'completed' | 'declined'): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, d);
  } catch {
    // Best-effort persistence; if SecureStore is unavailable the user
    // will simply be re-prompted next launch, which is acceptable.
  }
}
