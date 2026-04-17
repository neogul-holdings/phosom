import React from 'react';
import { View, Text } from 'react-native';
import { ThemeA } from '@/constants/theme';

export default function CreateStub() {
  return (
    <View style={{ flex: 1, backgroundColor: ThemeA.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: ThemeA.ink }}>Create (placeholder)</Text>
    </View>
  );
}
