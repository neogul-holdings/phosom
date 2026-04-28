import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeA } from '@/constants/theme';
import { runStartupAssetSweep } from '@/lib/assets/Reconciler';

export default function RootLayout() {
  useEffect(() => {
    // Wipe any editor scratch left over from a previous run and gc
    // unreferenced assets in the background. Failures are logged
    // inside the helper.
    runStartupAssetSweep();
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: ThemeA.bg }}>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor={ThemeA.bg} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: ThemeA.bg },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
          <Stack.Screen name="create-layout" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="editor" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="camera-session" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="frame-register" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="frame-detail" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="login" options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
