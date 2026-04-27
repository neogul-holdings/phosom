import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ThemeA } from '@/constants/theme';

type Props = {
  frameCount: number;
  bookmarkCount: number;
  photoCount: number;
};

export function StatsRow({ frameCount, bookmarkCount, photoCount }: Props) {
  return (
    <View style={styles.row}>
      <StatCard num={frameCount} label="만든 프레임" />
      <StatCard num={bookmarkCount} label="책갈피" />
      <StatCard num={photoCount} label="촬영 수" />
    </View>
  );
}

function StatCard({ num, label }: { num: number; label: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.num}>{num}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    backgroundColor: ThemeA.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: ThemeA.line,
    alignItems: 'center',
  },
  num: { fontSize: 20, fontWeight: '700', color: ThemeA.ink },
  label: { fontSize: 10, color: ThemeA.ink2, marginTop: 2 },
});
