import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View, Pressable } from 'react-native';
import { ThemeA } from '@/constants/theme';

export default function CameraSessionStub() {
  const p = useLocalSearchParams();
  return (
    <View style={{ flex: 1, backgroundColor: '#1a1612', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', marginBottom: 12 }}>Camera ({String(p.type ?? 'multi')}/{String(p.layout ?? 'mv')})</Text>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: ThemeA.accent }}>닫기</Text>
      </Pressable>
    </View>
  );
}
