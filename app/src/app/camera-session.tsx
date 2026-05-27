import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View, ActivityIndicator, Linking } from 'react-native';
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
import { backupPhoto, isSignedIn, OnlineStatus } from '@/online';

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
  const { preset, extractDir, loading: presetLoading, fallbackReason } = useCameraPreset({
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
  // Only auto-request camera permission once per mount to avoid spamming
  // the system dialog on every re-render.
  const permissionAskedRef = useRef(false);

  // Surface fallback reason as a toast so the user knows the preset was
  // substituted (server preset not downloaded, load error, etc.).
  useEffect(() => {
    if (fallbackReason) {
      console.log('[phosom:camera-session] preset fallback:', fallbackReason);
      toast.show({ kind: 'info', message: fallbackReason, durationMs: 4000 });
    }
  }, [fallbackReason]);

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

  // Ensure camera permission — only auto-request once to avoid re-prompting
  // the system dialog on re-mount or re-render.
  useEffect(() => {
    if (!permission?.granted && permission?.canAskAgain && !permissionAskedRef.current) {
      permissionAskedRef.current = true;
      requestPermission();
    }
  }, [permission]);

  // Load the most recent captured photo for the gallery-shortcut thumbnail.
  useEffect(() => {
    let cancelled = false;
    listCapturedPhotos().then((rows) => {
      if (cancelled) return;
      const first = rows[0];
      setLatestPhotoUri(first ? capturedPhotoUri(first.filename) : null);
    });
    return () => {
      cancelled = true;
    };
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
    // Validate all camera slots have been captured before composing.
    // Without this guard, a state bug could produce a composite with
    // blank areas and the user would only discover it after saving.
    const cameraSlots = slots;
    const uncaptured = cameraSlots.filter((s) => !captured[s.id]);
    if (uncaptured.length > 0) {
      console.warn('[phosom:camera-session] save blocked: uncaptured slots', {
        uncaptured: uncaptured.map((s) => ({ slot: s.slot, id: s.id })),
        totalSlots: cameraSlots.length,
        totalCaptured: Object.keys(captured).length,
      });
      toast.show({
        kind: 'error',
        message: `아직 촬영하지 않은 컷이 ${uncaptured.length}개 있어요. 모든 컷을 촬영한 후 저장해 주세요.`,
      });
      return;
    }
    setSaving(true);
    try {
      const { record, savedToAlbum, albumPermission } = await saveCompositeAndAlbum({
        preset,
        captured,
        textOverrides,
        extractDir,
        serverFrameId: p.serverFrameId,
      });
      console.log('[phosom:camera-session] save ok', {
        recordId: record.id,
        savedToAlbum,
        albumPermission,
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
      // Surface album save status to the user. ToastProvider wraps the
      // root layout so the toast survives router.replace.
      if (!savedToAlbum) {
        if (albumPermission === 'permanently_denied') {
          void dialog.confirm({
            title: '시스템 갤러리 저장 불가',
            message:
              '사진은 앱 내 갤러리에 저장되었지만, 시스템 갤러리 권한이 영구적으로 거부되어 있어요.\n\n설정 앱에서 Phosom의 사진 접근 권한을 허용해 주세요.',
            confirmText: '설정으로 이동',
            cancelText: '닫기',
          }).then((ok) => {
            if (ok) void Linking.openSettings();
          });
        } else {
          toast.show({
            kind: 'info',
            message:
              '사진은 앱 내 갤러리에 저장되었지만, 시스템 갤러리에는 저장되지 않았습니다.',
            durationMs: 5000,
          });
        }
      }
      // Land directly on the photos tab — that's where the photo the
      // user just shot will appear. Without the param mypage opens on
      // its last-active tab (typically 'frames') and the user has to
      // navigate to find their result.
      router.replace({ pathname: '/(tabs)/mypage', params: { tab: 'photos' } });
    } catch (e) {
      console.warn('[phosom:camera-session] save composite failed', e);
      const detail = (e as Error)?.message?.includes('canvas')
        ? '프레임 크기 정보를 확인할 수 없어요.'
        : '저장 공간이 부족하거나 일시적인 오류입니다. 다시 시도해 주세요.';
      toast.show({ kind: 'error', message: `사진을 저장하지 못했어요. ${detail}` });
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

  if (presetLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1a1612', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>
          프레임 불러오는 중...
        </Text>
      </View>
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
  if (OnlineStatus.isOffline()) {
    console.log('[phosom:camera-session] backup skipped — offline');
    return;
  }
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
