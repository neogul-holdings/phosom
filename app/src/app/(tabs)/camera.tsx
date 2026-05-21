import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { ThemeA } from '@/constants/theme';

// Hitting the "Camera" tab jumps straight into a fresh camera session.
export default function CameraTab() {
  useEffect(() => {
    const t = setTimeout(() => {
      router.replace('/camera-session?type=multi&layout=mv&title=Peach Garden · 4컷');
    }, 50);
    return () => clearTimeout(t);
  }, []);
  return <View style={{ flex: 1, backgroundColor: ThemeA.bg }} />;
}
