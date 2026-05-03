// Lightweight progress overlay shown while the editor is bulk-fetching
// the Korean font catalog. Mirrors BgRemoveProgressModal visually so
// the editor's blocking modals share one design language.

import React from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Radii, Spacing, ThemeA } from '@/constants/theme';

type Props = {
  visible: boolean;
  loaded: number;
  total: number;
};

export function FontPackProgressModal({ visible, loaded, total }: Props) {
  const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ActivityIndicator color={ThemeA.accent} />
          <Text style={styles.title}>폰트 다운로드 중</Text>
          <Text style={styles.sub}>
            {loaded} / {total} · {pct}%
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }]} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.five,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: ThemeA.bg,
    borderRadius: Radii.xl,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  title: { fontSize: 15, fontWeight: '700', color: ThemeA.ink, marginTop: 6 },
  sub: { fontSize: 12, color: ThemeA.ink2 },
  track: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: ThemeA.line,
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: {
    height: '100%',
    backgroundColor: ThemeA.accent,
  },
});
