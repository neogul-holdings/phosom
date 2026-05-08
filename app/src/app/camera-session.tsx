import { CameraView, useCameraPermissions } from 'expo-camera';
import * as MediaLibrary from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraFrameView } from '@/components/camera/CameraFrameView';
import { CameraPermissionGate } from '@/components/camera/CameraPermissionGate';
import { CameraSettingsRow } from '@/components/camera/CameraSettingsRow';
import { CameraShutterRow } from '@/components/camera/CameraShutterRow';
import { CameraTopBar } from '@/components/camera/CameraTopBar';
import { useCameraShutter } from '@/hooks/useCameraShutter';
import { listCapturedPhotos, markBackedUp, saveCapturedPhoto } from '@/lib/capturedPhotos';
import { backupPhoto, isSignedIn } from '@/online';
import { Preset, getCameraSlots } from '@/lib/operations';
import { capturedPhotoUri } from '@/lib/paths';
import { buildStarterPreset } from '@/lib/presetFactory';
import { loadPresetById } from '@/lib/presetSource';
import { composeFrame } from '@/lib/skia/composeFrame';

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

  const [permission, requestPermission] = useCameraPermissions();
  const [preset, setPreset] = useState<Preset | null>(null);
  const [extractDir, setExtractDir] = useState<string | undefined>(undefined);
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [flash, setFlash] = useState<'off' | 'auto' | 'on'>('off');
  const [timer, setTimer] = useState<0 | 3 | 5 | 10>(0);
  const [latestPhotoUri, setLatestPhotoUri] = useState<string | null>(null);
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

  // Load preset: from a saved preset id (any kind — bundled, local
  // user, or cached-server), else build from type/layout. The shared
  // loadPresetById resolver handles the kind branching; if it returns
  // null the preset isn't on disk yet (e.g. server frame opened
  // without a prior download) and we degrade to a starter.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (p.presetId) {
        try {
          const loaded = await loadPresetById(p.presetId);
          if (loaded) {
            if (!cancelled) {
              setPreset(loaded.preset);
              setExtractDir(loaded.extractDir);
            }
            return;
          }
          console.warn('camera-session: preset not on disk, falling back', p.presetId);
        } catch (e) {
          console.warn('Failed to load preset, falling back', e);
        }
      }
      const starter = buildStarterPreset({
        type: (p.type as any) ?? 'multi',
        layout: p.layout ?? 'mv',
      });
      if (!cancelled) {
        setPreset(starter);
        setExtractDir(undefined);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [p.presetId]);

  const slots = useMemo(() => (preset ? getCameraSlots(preset) : []), [preset]);

  const { captured, activeSlot, state, countdown, handleShutter } = useCameraShutter({
    cameraRef,
    slots,
    facing,
    timer,
  });

  const shotCount = Object.keys(captured).length;
  const title = p.title ?? preset?.meta.name ?? 'Phosom';

  const handleSave = async () => {
    try {
      if (!preset) return;
      // Off-screen Skia composite at canvas-native resolution. Source
      // photos are sampled from their full resolution into the final PNG,
      // unlike the previous view-shot path which was bound to display size.
      const uri = await composeFrame(preset, captured, textOverrides, { extractDir });
      const record = await saveCapturedPhoto({
        sourceUri: uri,
        presetId: preset.meta.id,
        presetName: preset.meta.name,
        serverFrameId: p.serverFrameId,
      });
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (perm.granted) await saveToPhosomAlbum(uri);
      // Auto-backup leg. Best-effort: a failed upload doesn't block
      // the gallery navigation — the row stays local-only and the
      // user can retry from the photo preview screen later.
      void backupCapturedPhoto({
        recordId: record.id,
        fileUri: capturedPhotoUri(record.filename),
        serverFrameId: p.serverFrameId,
        frameTitle: preset.meta.name,
      });
      router.replace('/(tabs)/mypage');
    } catch (e) {
      console.warn('save composite failed', e);
      router.back();
    }
  };

  const hint = state === 'live' ? '셔터를 눌러 사진을 촬영합니다' : '모든 컷을 촬영했어요! 저장해볼까요?';

  if (!permission) {
    return <View style={{ flex: 1, backgroundColor: '#1a1612' }} />;
  }
  if (!permission.granted) {
    return <CameraPermissionGate onRequest={requestPermission} />;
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
        paddingBottom={Math.max(insets.bottom + 12, 20)}
        onShutter={handleShutter}
        onSave={handleSave}
      />
    </View>
  );
}

const PHOSOM_ALBUM = 'Phosom';

/**
 * Best-effort cloud backup that runs alongside the local save. Only
 * triggers when the frame is server-hosted (serverFrameId present) AND
 * the user is signed in — otherwise the local row remains local-only
 * and the photo preview screen surfaces a retry affordance.
 *
 * Errors are intentionally swallowed at this layer: the user already
 * has a usable local photo, and the gallery navigation has already
 * completed by the time this resolves.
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

function guessExt(uri: string): string {
  const m = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(uri);
  return m ? m[1].toLowerCase() : 'png';
}

/**
 * Save a composite into the gallery's `Phosom` album so saved photos land at
 * `DCIM/Phosom/` instead of the gallery root. createAssetAsync first imports
 * the file at DCIM/, then addAssetsToAlbumAsync moves it (copy=false) into
 * the album. If the album doesn't exist yet, createAlbumAsync makes it and
 * uses the asset as the seed.
 */
async function saveToPhosomAlbum(fileUri: string): Promise<void> {
  const asset = await MediaLibrary.createAssetAsync(fileUri);
  const album = await MediaLibrary.getAlbumAsync(PHOSOM_ALBUM);
  if (album) {
    await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
  } else {
    await MediaLibrary.createAlbumAsync(PHOSOM_ALBUM, asset, false);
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
