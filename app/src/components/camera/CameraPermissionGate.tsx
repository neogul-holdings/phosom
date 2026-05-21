import { router } from 'expo-router';
import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { ThemeA } from '@/constants/theme';

type Props = {
  onRequest: () => void;
  /**
   * True when the OS permission has been denied with "don't ask again".
   * In this state {@link onRequest} is a no-op — Android refuses to show
   * the system dialog again until the user toggles it from app settings,
   * so we route the primary CTA to {@link Linking.openSettings} instead.
   */
  permanentlyDenied?: boolean;
};

export function CameraPermissionGate({ onRequest, permanentlyDenied }: Props) {
  const handlePrimary = permanentlyDenied
    ? () => {
        void Linking.openSettings();
      }
    : onRequest;
  const primaryLabel = permanentlyDenied ? '설정 열기' : '권한 허용';
  const description = permanentlyDenied
    ? '권한 요청이 거부되어 있어요. 시스템 설정에서 카메라 권한을 허용해 주세요.'
    : '프레임에 사진을 담으려면 카메라 접근 권한이 필요합니다.';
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
        style={{
          color: 'rgba(255,255,255,0.6)',
          fontSize: 12,
          textAlign: 'center',
          marginBottom: 20,
          lineHeight: 18,
        }}>
        {description}
      </Text>
      <Pressable
        onPress={handlePrimary}
        style={{
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 999,
          backgroundColor: ThemeA.accent,
        }}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>{primaryLabel}</Text>
      </Pressable>
      <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
        <Text style={{ color: 'rgba(255,255,255,0.6)' }}>돌아가기</Text>
      </Pressable>
    </View>
  );
}
