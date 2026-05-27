import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraFrameView } from '@/components/camera/CameraFrameView';
import { CameraPermissionGate } from '@/components/camera/CameraPermissionGate';
import { CameraSettingsRow } from '@/components/camera/CameraSettingsRow';
import { CameraShutterRow } from '@/components/camera/CameraShutterRow';
import { CameraTopBar } from '@/components/camera/CameraTopBar';
import { useDialog } from '@/components/dialog/DialogProvider';
import { useToast } from '@/components/toast/ToastProvider';
import { useCameraPreset } from '@/hooks/useCameraPreset';
import { useCameraShutter } from '@/hooks/useCameraShutter';
import { saveCompositeAndAlbum } from '@/lib/cameraSave';
import { listCapturedPhotos, markBackedUp } from '@/lib/capturedPhotos';
import { getCameraSlots } from '@/lib/operations';
import { capturedPhotoUri } from '@/lib/paths';
import { coercePresetType } from '@/lib/presetFactory';
import { backupPhoto, isSignedIn } from '@/online';

export default function CameraSession() {
  const p = useLocalSearchParams<{
    presetId?: string;
    type?: string;
    layout?: string;
    title?: string;
    /** Server frame's Long PK (stringified). Forwarded by frame-detail
       when the user enters from a server-hosted frame. Drives the
       post-capture auto-backup leg. Absent for bundled/local frames. */
    serverFrameId?: string;
  }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const dialog = useDialog();

  const [permission, requestPermission] = useCameraPermissions();
  const { preset, extractDir } = useCameraPreset({
    presetId: p.presetId,
    type: coercePresetType(p.type, 'multi'),
    layout: p.layout,
  });
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [flash, setFlash] = useState<'off' | 'auto' | 'on'>('off');
  const [timer, setTimer] = useState<0 | 3 | 5 | 10>(0);
  const [latestPhotoUri, setLatestPhotoUri] = useState<string | null>(null);
  // Guards the save pipeline (composite + DB + album + backup) so a
  // double-tap on the save button doesn't produce duplicate photos/rows.
  const [saving, setSaving] = useState(false);
  // Per-shoot drawText overrides. Lives only in component state so leaving
  // the screen wipes the edits — the underlying preset file is never
  // touched.
  const [textOverrides, setTextOverrides] = useState<Record<string, string>>({});
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const cameraRef = useRef<CameraView | null>(null);

  const onChangeTextOverride = useCallback((id: string, value: string) => {
    setTextOverrides((prev) => ({ ...prev, [id]: value }));
  }, []);
  const onCommitTextEdit = useCallback(() => setEditingTextId(null), []);
  const dismissTextEdit = useCallback(() => {
    if (editingTextId !== null) {
      setEditingTextId(null);
      Keyboard.dismiss();
    }
  }, [editingTextId]);

  // Ensure permission
  useEffect(() => {
    if (!permission?.granted && permission?.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  // Load the most recent captured photo for the gallery-shortcut thumbnail.
  useEffect(() => {
    listCapturedPhotos().then((rows) => {
      const first = rows[0];
      setLatestPhotoUri(first ? capturedPhotoUri(first.filename) : null);
    });
  }, []);

  const slots = useMemo(() => (preset ? getCameraSlots(preset) : []), [preset]);

  const { captured, activeSlot, state, countdown, handleShutter } = useCameraShutter({
    cameraRef,
    slots,
    facing,
    timer,
    onError: () =>
      toast.show({ kind: 'error', message: '사진 촬영에 실패했어요. 다시 시도해 주세요.' }),
  });

  const shotCount = Object.keys(captured).length;
  const title = p.title ?? preset?.meta.name ?? 'Phosom';

  const handleSave = async () => {
    if (saving || !preset) return;
    setSaving(true);
    try {
      const { record, savedToAlbum } = await saveCompositeAndAlbum({
        preset,
        captured,
        textOverrides,
        extractDir,
        serverFrameId: p.serverFrameId,
      });
      console.log('[phosom:camera-session] save ok', {
        recordId: record.id,
        savedToAlbum,
        presetId: preset.meta.id,
      });
      // Auto-backup leg. Best-effort: a failed upload doesn't block
      // the gallery navigation — the row stays local-only and the
      // user can retry from the photo preview screen later.
      void backupCapturedPhoto({
        recordId: record.id,
        fileUri: capturedPhotoUri(record.filename),
        serverFrameId: p.serverFrameId,
        frameTitle: preset.meta.name,
      });
      // Land directly on the photos tab — that's where the photo the
      // user just shot will appear. Without the param mypage opens on
      // its last-active tab (typically 'frames') and the user has to
      // navigate to find their result.
      router.replace({ pathname: '/(tabs)/mypage', params: { tab: 'photos' } });
    } catch (e) {
      console.warn('[phosom:camera-session] save composite failed', e);
      toast.show({ kind: 'error', message: '사진을 저장하지 못했어요. 다시 시도해 주세요.' });
      // Success navigates away (unmount), so only the error path re-enables.
      setSaving(false);
    }
  };

  const handleOpenGallery = async () => {
    // Guard mid-shoot: leaving without saving discards every captured
    // slot since `captured` lives only in component state. shotCount
    // === 0 means we haven't taken anything yet — straight nav is safe.
    if (shotCount > 0) {
      const ok = await dialog.confirm({
        title: '촬영 중인 사진이 있어요',
        message: '갤러리로 이동하면 촬영한 컷이 저장되지 않고 사라져요. 계속할까요?',
        confirmText: '나가기',
        destructive: true,
      });
      if (!ok) return;
    }
    router.push({ pathname: '/(tabs)/mypage', params: { tab: 'photos' } });
  };

  const hint = state === 'live' ? '셔터를 눌러 사진을 촬영합니다' : '모든 컷을 촬영했어요! 저장해볼까요?';

  if (!permission) {
    return <View style={{ flex: 1, backgroundColor: '#1a1612' }} />;
  }
  if (!permission.granted) {
    return (
      <CameraPermissionGate
        onRequest={requestPermission}
        permanentlyDenied={!permission.canAskAgain}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1612' }}>
      <CameraTopBar
        title={title}
        shotCount={shotCount}
        totalSlots={slots.length}
        onFlipCamera={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
        paddingTop={insets.top + 8}
      />

      <CameraSettingsRow
        timer={timer}
        flash={flash}
        onChangeTimer={setTimer}
        onChangeFlash={setFlash}
      />

      <Pressable style={styles.frameArea} onPress={dismissTextEdit}>
        <FrameFitter
          render={(w, h) =>
            preset ? (
              <CameraFrameView
                preset={preset}
                activeSlot={activeSlot}
                captured={captured}
                facing={facing}
                flash={flash}
                maxWidth={w}
                maxHeight={h}
                cameraRef={cameraRef}
                textOverrides={textOverrides}
                editingTextId={editingTextId}
                onStartTextEdit={setEditingTextId}
                onChangeTextOverride={onChangeTextOverride}
                onCommitTextEdit={onCommitTextEdit}
                resolveCtx={{ extractDir }}
              />
            ) : null
          }
        />
        {countdown !== null && (
          <View pointerEvents="none" style={styles.countdownOverlay}>
            <Text style={styles.countdownText}>{countdown}</Text>
          </View>
        )}
      </Pressable>

      <View style={{ alignItems: 'center', padding: 12 }}>
        <View style={styles.hintPill}>
          {state === 'live' && <View style={styles.liveDot} />}
          <Text style={styles.hintText}>{hint}</Text>
        </View>
      </View>

      <CameraShutterRow
        state={state}
        countdown={countdown}
        latestPhotoUri={latestPhotoUri}
        saving={saving}
        paddingBottom={Math.max(insets.bottom + 12, 20)}
        onShutter={handleShutter}
        onSave={handleSave}
        onOpenGallery={handleOpenGallery}
      />
    </View>
  );
}

function guessExt(uri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(uri);
  return m ? m[1].toLowerCase() : 'png';
}

/**
 * Best-effort cloud backup that runs alongside the local save. Only
 * triggers when the frame is server-hosted (serverFrameId present) AND
 * the user is signed in — otherwise the local row remains local-only
 * and the photo preview screen surfaces a retry affordance.
 *
 * Errors are intentionally swallowed at this layer: the user already
 * has a usable local photo, and the gallery navigation has already
 * completed by the time this resolves. Lives in the route component
 * because it crosses the offline → online boundary; lib/cameraSave.ts
 * stays offline-only.
 */
async function backupCapturedPhoto(input: {
  recordId: string;
  fileUri: string;
  serverFrameId: string | undefined;
  frameTitle: string;
}): Promise<void> {
  if (!input.serverFrameId) return;
  if (!(await isSignedIn())) return;
  const ext = guessExt(input.fileUri);
  try {
    const photo = await backupPhoto({
      fileUri: input.fileUri,
      ext,
      frameId: input.serverFrameId,
      frameTitle: input.frameTitle,
    });
    await markBackedUp(input.recordId, {
      serverId: photo.id,
      imageUrl: photo.imageUrl,
    });
  } catch (e) {
    console.warn('[phosom:photos] auto-backup failed', e);
  }
}

function FrameFitter({ render }: { render: (w: number, h: number) => React.ReactNode }) {
  const [d, setD] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      onLayout={(e) => setD({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      {d && render(d.w, d.h)}
    </View>
  );
}

const styles = StyleSheet.create({
  frameArea: { flex: 1 },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ff4e4e' },
  hintText: { fontSize: 12, color: '#fff' },
  countdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  countdownText: {
    fontSize: 96,
    fontWeight: '700',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 8,
  },
});
