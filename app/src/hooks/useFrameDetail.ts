import { useEffect, useState } from 'react';

import { getFrame, type Frame } from '@/api/frames';
import { resolveServerPresetUri } from '@/api/presetDownload';
import { useCurrentUser } from '@/api/session';
import { hasBundledPresetById, resolveBundledPresetUri } from '@/lib/bundledPresets';
import { isBookmarked } from '@/lib/bookmarks';
import { loadPreset, type LoadedPreset } from '@/lib/preset';

type Args = { presetId?: string; presetPath?: string };

export type FrameDetailData = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  error: string | null;
  serverFrame: Frame | null;
  setServerFrame: (f: Frame | ((prev: Frame | null) => Frame | null) | null) => void;
  bookmarked: boolean;
  setBookmarked: (v: boolean) => void;
  isServerFrame: boolean;
};

export function useFrameDetail({ presetId, presetPath }: Args): FrameDetailData {
  const [loaded, setLoaded] = useState<LoadedPreset | null>(null);
  const [resolvedPath, setResolvedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [serverFrame, setServerFrameState] = useState<Frame | null>(null);
  const user = useCurrentUser();
  const userId = user?.id ?? null;

  const isServerFrame = !!presetId && !hasBundledPresetById(presetId);

  // Server-side metadata (likes, downloads, owner). Only fetched when the
  // frame is server-hosted — bundled presets render without the stats strip.
  // Re-runs on userId change so likedByMe / owner-derived flags refresh
  // after sign-in or sign-out without needing the screen to remount.
  useEffect(() => {
    if (!presetId || !isServerFrame) {
      setServerFrameState(null);
      return;
    }
    let cancelled = false;
    getFrame(presetId)
      .then((f) => {
        if (!cancelled) setServerFrameState(f);
      })
      .catch((err) => console.warn('useFrameDetail: metadata fetch failed', err));
    return () => {
      cancelled = true;
    };
  }, [presetId, isServerFrame, userId]);

  useEffect(() => {
    const target = presetId ? { presetId } : presetPath ? { presetPath } : null;
    if (!target) return;
    isBookmarked(target).then(setBookmarked);
  }, [presetId, presetPath]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const path =
          presetPath ??
          (presetId
            ? hasBundledPresetById(presetId)
              ? await resolveBundledPresetUri(presetId)
              : await resolveServerPresetUri(presetId)
            : null);
        if (!path) return;
        const result = await loadPreset(path);
        if (cancelled) return;
        setResolvedPath(path);
        setLoaded(result);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? '불러오기 실패');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetPath, presetId]);

  const setServerFrame: FrameDetailData['setServerFrame'] = (f) => {
    if (typeof f === 'function') setServerFrameState(f as any);
    else setServerFrameState(f);
  };

  return {
    loaded,
    resolvedPath,
    error,
    serverFrame,
    setServerFrame,
    bookmarked,
    setBookmarked,
    isServerFrame,
  };
}
