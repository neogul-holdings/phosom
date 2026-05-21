import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { RoundIconButton } from '@/components/RoundIconButton';

type Props = {
  title: string;
  shotCount: number;
  totalSlots: number;
  onFlipCamera: () => void;
  paddingTop: number;
};

export function CameraTopBar({ title, shotCount, totalSlots, onFlipCamera, paddingTop }: Props) {
  return (
    <View style={[styles.topBar, { paddingTop }]}>
      <RoundIconButton icon="close" variant="overlay" iconSize={18} onPress={() => router.back()} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subTitle}>
          {shotCount} / {totalSlots} 촬영됨
        </Text>
      </View>
      <RoundIconButton icon="flip" variant="overlay" iconSize={18} onPress={onFlipCamera} />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 13, fontWeight: '700', color: '#fff' },
  subTitle: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
});
