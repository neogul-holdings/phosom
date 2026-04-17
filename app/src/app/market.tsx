import { router } from 'expo-router';
import React from 'react';
import { Text, View, Pressable } from 'react-native';
import { ThemeA } from '@/constants/theme';

export default function MarketStub() {
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: ThemeA.ink }}>Market (placeholder)</Text>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: ThemeA.accent, marginTop: 12 }}>뒤로</Text>
      </Pressable>
    </View>
  );
}
