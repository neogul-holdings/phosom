// Slim banner that screens drop in when OnlineStatus says we're offline.
//
// "다시 시도" calls probeOnline so the user can force a re-check after
// reconnecting. Probe success will flip OnlineStatus and unmount the
// banner via the parent's online check.

import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radii, Spacing, ThemeA } from '@/constants/theme';

import { probeOnline } from '../http/client';

type Props = {
  /** Override the default copy when the banner sits above a specific section. */
  message?: string;
};

export function OfflineBanner({ message = '오프라인이에요. 일부 기능을 잠시 쉬어가요.' }: Props) {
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
    <View style={styles.row}>
      <Icon name="bookmark" size={14} color={ThemeA.ink2} />
      <Text style={styles.text} numberOfLines={2}>
        {message}
      </Text>
      <Pressable style={styles.retry} onPress={onRetry} disabled={busy}>
        {busy ? (
          <ActivityIndicator size="small" color={ThemeA.ink} />
        ) : (
          <Text style={styles.retryText}>다시 시도</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.five,
    marginBottom: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: 10,
    borderRadius: Radii.lg,
    backgroundColor: ThemeA.bg2,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  text: { flex: 1, fontSize: 12, color: ThemeA.ink2 },
  retry: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: ThemeA.card,
    borderWidth: 1,
    borderColor: ThemeA.line,
  },
  retryText: { fontSize: 12, color: ThemeA.ink, fontWeight: '700' },
});
