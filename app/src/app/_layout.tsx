import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DialogProvider } from '@/components/dialog/DialogProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PermissionConsent, usePermissionConsent } from '@/components/PermissionConsent';
import { ToastProvider } from '@/components/toast/ToastProvider';
import { ThemeA } from '@/constants/theme';
import { runStartupAssetSweep } from '@/lib/assets/Reconciler';
import { pruneOldComposites } from '@/lib/skia/composeFrame';
import { probeOnline } from '@/online';

export default function RootLayout() {
  const consent = usePermissionConsent();

  useEffect(() => {
    // Wipe any editor scratch left over from a previous run and gc
    // unreferenced assets in the background. Failures are logged
    // inside the helper.
    runStartupAssetSweep();

    // Prune composite temp files older than 7 days. Runs once at
    // startup alongside the asset sweep rather than inline on every
    // camera save to avoid per-save I/O overhead.
    pruneOldComposites().catch((e) =>
      console.warn('RootLayout: pruneOldComposites failed', e),
    );

    // Seed OnlineStatus on launch and re-probe whenever the app comes
    // back to the foreground — that's when network conditions are most
    // likely to have changed. Failures are silent; the controller logs
    // its own state transitions.
    probeOnline();
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') probeOnline();
    });
    return () => {
      appStateSub.remove();
    };
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: ThemeA.bg }}>
      <SafeAreaProvider>
        <ToastProvider>
        <DialogProvider>
          <StatusBar style="dark" backgroundColor={ThemeA.bg} />
          <ErrorBoundary>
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
            {/* New-user signup completion. Reached only via
                router.replace from LoginScreen when isNewUser=true,
                so back gesture lands on the previous tab rather than
                bouncing into the login modal again. */}
            <Stack.Screen name="nickname-setup" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="profile-edit" options={{ animation: 'slide_from_right' }} />
          </Stack>
          {/*
            KCC pre-permission notice. Renders on top of every route until
            acknowledged so contextual OS permission dialogs (camera,
            gallery) only appear after the user has seen what will be
            asked. The modal blocks back-navigation and itself does not
            trigger any runtime permission request.
          */}
          <PermissionConsent
            visible={consent.status === 'show'}
            onAcknowledge={consent.acknowledge}
          />
          </ErrorBoundary>
        </DialogProvider>
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
