import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { ThemeA } from '@/constants/theme';

export default function CreateLayoutStub() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: ThemeA.ink }}>Create Layout ({type ?? 'empty'})</Text>
    </View>
  );
}
