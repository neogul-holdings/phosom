import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';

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
      <Pressable style={styles.iconBtn} onPress={() => router.back()}>
        <Icon name="close" size={18} color="#fff" />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subTitle}>
          {shotCount} / {totalSlots} 촬영됨
        </Text>
      </View>
      <Pressable style={styles.iconBtn} onPress={onFlipCamera}>
        <Icon name="flip" size={18} color="#fff" />
      </Pressable>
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
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13, fontWeight: '700', color: '#fff' },
  subTitle: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
});
