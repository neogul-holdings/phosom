import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View, Pressable } from 'react-native';
import { ThemeA } from '@/constants/theme';

export default function EditorStub() {
  const p = useLocalSearchParams();
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: ThemeA.ink, marginBottom: 12 }}>Editor ({String(p.type ?? 'empty')}/{String(p.layout ?? '')})</Text>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: ThemeA.accent }}>뒤로</Text>
      </Pressable>
    </View>
  );
}
