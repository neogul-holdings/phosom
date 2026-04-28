import { useEffect, useState } from 'react';

import { hasBundledPresetById, resolveBundledPresetUri } from '@/lib/bundledPresets';
import { isBookmarked } from '@/lib/bookmarks';
import { loadPreset, type LoadedPreset } from '@/lib/preset';

import { useOnlineStatus } from '../../status/useOnlineStatus';
import { useCurrentUser } from '../../auth/session';
import { getFrame, type Frame } from '../api';
import { hasCachedServerPreset, resolveServerPresetUri } from '../presetDownload';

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
  const online = useOnlineStatus();

  const isServerFrame = !!presetId && !hasBundledPresetById(presetId);

  // Server-side metadata (likes, downloads, owner). Only fetched when the
  // frame is server-hosted AND we're online — bundled presets render
  // without the stats strip, and offline-cached server frames render
  // with whatever stats they had on their last fetch (or none).
  // Re-runs on userId / online toggles so likedByMe and the stats
  // strip refresh after sign-in or reconnection without remounting.
  useEffect(() => {
    if (!presetId || !isServerFrame) {
      setServerFrameState(null);
      return;
    }
    if (!online) return;
    let cancelled = false;
    getFrame(presetId)
      .then((f) => {
        if (!cancelled) setServerFrameState(f);
      })
      .catch((err) => console.warn('useFrameDetail: metadata fetch failed', err));
    return () => {
      cancelled = true;
    };
  }, [presetId, isServerFrame, userId, online]);

  useEffect(() => {
    const target = presetId ? { presetId } : presetPath ? { presetPath } : null;
    if (!target) return;
    isBookmarked(target).then(setBookmarked);
  }, [presetId, presetPath]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        let path: string | null = null;
        if (presetPath) {
          path = presetPath;
        } else if (presetId) {
          if (hasBundledPresetById(presetId)) {
            path = await resolveBundledPresetUri(presetId);
          } else if (online || hasCachedServerPreset(presetId)) {
            // Offline + uncached server frames can't be loaded — surface a
            // user-readable error instead of letting the network call
            // throw a generic message from deep inside fetch().
            path = await resolveServerPresetUri(presetId);
          } else {
            if (!cancelled) {
              setError('오프라인이라 이 프레임을 불러올 수 없어요. 연결되면 다시 열어주세요.');
            }
            return;
          }
        }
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
  }, [presetPath, presetId, online]);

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
