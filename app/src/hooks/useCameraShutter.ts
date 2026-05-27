import type { CameraView } from 'expo-camera';
import { FlipType, ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useRef, useState } from 'react';

import type { TakeCameraOp } from '@/lib/operations';

type Args = {
  cameraRef: React.RefObject<CameraView | null>;
  slots: TakeCameraOp[];
  facing: 'front' | 'back';
  timer: 0 | 3 | 5 | 10;
  /** Called when a capture attempt throws. The route surfaces this to the
      user (toast); the hook stays offline-only and UI-agnostic. Without it
      a failed takePictureAsync was swallowed silently, leaving the shutter
      looking dead with no feedback. */
  onError?: (e: unknown) => void;
};

export type CamState = 'live' | 'done';

export function useCameraShutter({ cameraRef, slots, facing, timer, onError }: Args) {
  const [captured, setCaptured] = useState<Record<string, string>>({});
  const [activeSlot, setActiveSlot] = useState(0);
  const [state, setState] = useState<CamState>('live');
  const [countdown, setCountdown] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Guards the await window of a single capture so a rapid double-tap with
  // timer=0 can't fire two takePictureAsync into the same slot.
  const capturingRef = useRef(false);

  // Frames with no takeCamera ops (e.g. ticket / certificate templates that
  // only need text edits) are treated as already shot — the save button
  // activates immediately and the shutter stays disabled, all without a
  // separate code path on the camera screen.
  useEffect(() => {
    setState(slots.length === 0 ? 'done' : 'live');
  }, [slots.length]);

  // Clear a running countdown if the screen unmounts mid-count. Without
  // this, leaving during a timer lets the interval fire captureActive on a
  // torn-down component — setState + takePictureAsync on a released camera.
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const captureActive = async () => {
    if (capturingRef.current) {
      console.log('[phosom:shutter] captureActive blocked: already capturing');
      return;
    }
    capturingRef.current = true;
    try {
      const active = slots.find((s) => s.slot === activeSlot);
      if (!active) {
        console.warn('[phosom:shutter] captureActive: no active slot found', {
          activeSlot,
          slotIndices: slots.map((s) => s.slot),
        });
        return;
      }
      console.log('[phosom:shutter] captureActive start', {
        slot: active.slot,
        opId: active.id,
        facing,
        flash: 'off',
      });
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.9, shutterSound: false });
      console.log('[phosom:shutter] takePictureAsync result', {
        hasUri: !!photo?.uri,
        uriSample: photo?.uri ? `${photo.uri.slice(0, 40)}...` : 'null',
        width: photo?.width,
        height: photo?.height,
      });
      if (!photo?.uri) {
        console.warn('[phosom:shutter] takePictureAsync returned no uri — slot not captured', {
          slot: active.slot,
          opId: active.id,
        });
        return;
      }
      // Front camera: mirror captured photo to match the natural
      // selfie preview (which CameraView shows mirrored by default).
      let finalUri = photo.uri;
      if (facing === 'front') {
        console.log('[phosom:shutter] front camera flip');
        const flipped = await ImageManipulator.manipulate(photo.uri)
          .flip(FlipType.Horizontal)
          .renderAsync()
          .then((r) => r.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 }));
        finalUri = flipped.uri;
      }
      setCaptured((m) => ({ ...m, [active.id]: finalUri }));
      console.log('[phosom:shutter] slot captured', {
        slot: active.slot,
        opId: active.id,
        capturedCount: Object.keys({ ...captured, [active.id]: finalUri }).length,
        totalSlots: slots.length,
      });

      const nextSlot = slots
        .map((s) => s.slot)
        .sort((a, b) => a - b)
        .find((s) => s > activeSlot);
      if (nextSlot !== undefined) {
        console.log('[phosom:shutter] advancing to next slot', { from: activeSlot, to: nextSlot });
        setActiveSlot(nextSlot);
        setState('live');
      } else {
        console.log('[phosom:shutter] all slots captured — session done', {
          totalCaptured: Object.keys(captured).length + 1,
          totalSlots: slots.length,
        });
        setState('done');
      }
    } catch (e) {
      console.warn('[phosom:shutter] capture failed', e);
      onError?.(e);
    } finally {
      capturingRef.current = false;
    }
  };

  const handleShutter = async () => {
    if (state !== 'live' || countdown !== null || capturingRef.current) return;
    if (timer === 0) {
      await captureActive();
      return;
    }
    setCountdown(timer);
    let remaining = timer;
    intervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        setCountdown(null);
        captureActive();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  return {
    captured,
    activeSlot,
    state,
    countdown,
    handleShutter,
  };
}
