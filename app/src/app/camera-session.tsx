import { CameraView, useCameraPermissions } from 'expo-camera';
import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as MediaLibrary from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CameraFrameHandle, CameraFrameView } from '@/components/camera/CameraFrameView';
import { Icon, IconName } from '@/components/Icon';
import { ThemeA } from '@/constants/theme';
import { listCapturedPhotos, saveCapturedPhoto } from '@/lib/capturedPhotos';
import { Preset, TakeCameraOp, getRenderOps } from '@/lib/operations';
import { loadPreset } from '@/lib/preset';
import { buildStarterPreset } from '@/lib/presetFactory';

type CamState = 'live' | 'done';

export default function CameraSession() {
  const p = useLocalSearchParams<{
    presetPath?: string;
    type?: string;
    layout?: string;
    title?: string;
  }>();
  const insets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [preset, setPreset] = useState<Preset | null>(null);
  const [state, setState] = useState<CamState>('live');
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [captured, setCaptured] = useState<Record<string, string>>({});
  const [activeSlot, setActiveSlot] = useState(0);
  const [flash, setFlash] = useState<'off' | 'auto' | 'on'>('off');
  const [timer, setTimer] = useState<0 | 3 | 5 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [latestPhotoUri, setLatestPhotoUri] = useState<string | null>(null);
  const frameRef = useRef<CameraFrameHandle>(null);
  const cameraRef = useRef<CameraView | null>(null);

  // Ensure permission
  useEffect(() => {
    if (!permission?.granted && permission?.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  // Load the most recent captured photo for the gallery-shortcut thumbnail.
  useEffect(() => {
    listCapturedPhotos().then((rows) => setLatestPhotoUri(rows[0]?.uri ?? null));
  }, []);

  // Load preset: from a saved preset path, else build from type/layout.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (p.presetPath) {
        try {
          const loaded = await loadPreset(p.presetPath);
          if (!cancelled) {
            setPreset({ ...loaded.preset, operations: loaded.resolvedOperations });
            return;
          }
        } catch (e) {
          console.warn('Failed to load preset, falling back', e);
        }
      }
      const starter = buildStarterPreset({
        type: (p.type as any) ?? 'multi',
        layout: p.layout ?? 'mv',
      });
      if (!cancelled) setPreset(starter);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [p.presetPath]);

  const slots = useMemo(
    () => (preset ? (getRenderOps(preset).filter((o) => o.op === 'takeCamera') as TakeCameraOp[]) : []),
    [preset],
  );

  const shotCount = Object.keys(captured).length;
  const title = p.title ?? preset?.meta.name ?? 'Phosom';

  const captureActive = async () => {
    if (!preset) return;
    try {
      const active = slots.find((s) => s.slot === activeSlot);
      if (!active) return;
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.9, shutterSound: false });
      if (photo?.uri) {
        // Front camera: mirror captured photo to match the natural
        // selfie preview (which CameraView shows mirrored by default).
        let finalUri = photo.uri;
        if (facing === 'front') {
          const flipped = await ImageManipulator.manipulate(photo.uri)
            .flip(FlipType.Horizontal)
            .renderAsync()
            .then((r) => r.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 }));
          finalUri = flipped.uri;
        }
        setCaptured((m) => ({ ...m, [active.id]: finalUri }));
      }
      const nextSlot = slots
        .map((s) => s.slot)
        .sort((a, b) => a - b)
        .find((s) => s > activeSlot);
      if (nextSlot !== undefined) {
        setActiveSlot(nextSlot);
        setState('live');
      } else {
        setState('done');
      }
    } catch (e) {
      console.warn('shutter failed', e);
    }
  };

  const handleShutter = async () => {
    if (!preset || state !== 'live' || countdown !== null) return;
    if (timer === 0) {
      await captureActive();
      return;
    }
    // Countdown then capture. setInterval drives the visible number.
    setCountdown(timer);
    let remaining = timer;
    const iv = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(iv);
        setCountdown(null);
        captureActive();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const handleSave = async () => {
    try {
      const uri = await frameRef.current?.capture();
      if (!uri) return;
      await saveCapturedPhoto({
        sourceUri: uri,
        presetId: preset?.meta.id,
        presetName: preset?.meta.name,
      });
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (perm.granted) await MediaLibrary.saveToLibraryAsync(uri);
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
    return (
      <View style={{ flex: 1, backgroundColor: '#1a1612', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 10 }}>카메라 권한이 필요해요</Text>
        <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center', marginBottom: 20 }}>
          프레임에 사진을 담으려면 카메라 접근 권한이 필요합니다.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={{ paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999, backgroundColor: ThemeA.accent }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>권한 허용</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: 'rgba(255,255,255,0.6)' }}>돌아가기</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1612' }}>
      {/* top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <Icon name="close" size={18} color="#fff" />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subTitle}>
            {shotCount} / {slots.length} 촬영됨
          </Text>
        </View>
        <Pressable style={styles.iconBtn} onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}>
          <Icon name="flip" size={18} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.settingsRow}>
        <CamSetting
          icon="timer"
          label={timer === 0 ? 'Off' : `${timer}s`}
          active={timer !== 0}
          onPress={() =>
            setTimer((t) => (t === 0 ? 3 : t === 3 ? 5 : t === 5 ? 10 : 0))
          }
        />
        <CamSetting
          icon="flash"
          label={flash === 'off' ? 'Off' : flash === 'auto' ? 'Auto' : 'On'}
          active={flash !== 'off'}
          onPress={() =>
            setFlash((f) => (f === 'off' ? 'auto' : f === 'auto' ? 'on' : 'off'))
          }
        />
      </View>

      {/* frame */}
      <View style={styles.frameArea}>
        <FrameFitter
          render={(w, h) =>
            preset ? (
              <CameraFrameView
                ref={frameRef}
                preset={preset}
                activeSlot={activeSlot}
                captured={captured}
                facing={facing}
                flash={flash}
                maxWidth={w}
                maxHeight={h}
                cameraRef={cameraRef}
              />
            ) : null
          }
        />
        {countdown !== null && (
          <View pointerEvents="none" style={styles.countdownOverlay}>
            <Text style={styles.countdownText}>{countdown}</Text>
          </View>
        )}
      </View>

      {/* hint */}
      <View style={{ alignItems: 'center', padding: 12 }}>
        <View style={styles.hintPill}>
          {state === 'live' && <View style={styles.liveDot} />}
          <Text style={styles.hintText}>{hint}</Text>
        </View>
      </View>

      {/* shutter row */}
      <View style={[styles.shutterRow, { paddingBottom: Math.max(insets.bottom + 12, 20) }]}>
        <Pressable
          style={styles.circBtn}
          onPress={() =>
            router.push({ pathname: '/(tabs)/mypage', params: { tab: 'photos' } })
          }
          accessibilityLabel="촬영한 사진 보기">
          {latestPhotoUri ? (
            <ExpoImage
              source={{ uri: latestPhotoUri }}
              style={styles.circBtnThumb}
              contentFit="cover"
            />
          ) : (
            <Icon name="image" size={22} color="#fff" />
          )}
        </Pressable>
        <Pressable
          onPress={handleShutter}
          disabled={state !== 'live' || countdown !== null}
          style={[
            styles.shutter,
            { backgroundColor: state === 'live' ? '#ff4e4e' : 'rgba(255,255,255,0.3)' },
          ]}
          accessibilityLabel="셔터">
          <View style={styles.shutterInner} />
        </Pressable>
        <Pressable
          style={[
            styles.circBtn,
            state === 'done' && { backgroundColor: ThemeA.accent },
          ]}
          onPress={state === 'done' ? handleSave : undefined}
          disabled={state !== 'done'}
          accessibilityLabel="촬영 완료 및 저장">
          <Icon name="check" size={22} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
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

function CamSetting({
  icon,
  label,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ alignItems: 'center', gap: 4, opacity: active ? 1 : 0.55, paddingHorizontal: 4 }}
      hitSlop={8}>
      <Icon name={icon} size={18} color="#fff" />
      <Text style={{ fontSize: 10, color: '#fff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13, fontWeight: '700', color: '#fff' },
  subTitle: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 8,
  },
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
  shutterRow: {
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  circBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  circBtnThumb: { width: '100%', height: '100%' },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 28, height: 28, borderRadius: 6, backgroundColor: '#fff' },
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
