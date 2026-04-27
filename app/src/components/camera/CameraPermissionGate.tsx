import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { ThemeA } from '@/constants/theme';

export function CameraPermissionGate({ onRequest }: { onRequest: () => void }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#1a1612',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}>
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 10 }}>
        카메라 권한이 필요해요
      </Text>
      <Text
        style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center', marginBottom: 20 }}>
        프레임에 사진을 담으려면 카메라 접근 권한이 필요합니다.
      </Text>
      <Pressable
        onPress={onRequest}
        style={{
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 999,
          backgroundColor: ThemeA.accent,
        }}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>권한 허용</Text>
      </Pressable>
      <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
        <Text style={{ color: 'rgba(255,255,255,0.6)' }}>돌아가기</Text>
      </Pressable>
    </View>
  );
}
