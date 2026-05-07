import { useCallback, useEffect, useState } from 'react';

import { hasBundledPresetById } from '@/lib/bundledPresets';
import { isBookmarked } from '@/lib/bookmarks';
import { loadPreset, type LoadedPreset } from '@/lib/preset';
import { locatePreset } from '@/lib/presetSource';

import { useOnlineStatus } from '../../status/useOnlineStatus';
import { useCurrentUser } from '../../auth/session';
import { getFrame, type Frame } from '../api';
import { resolveServerPresetUri } from '../presetDownload';

type Args = { presetId?: string };

export type FrameDetailData = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  error: string | null;
  serverFrame: Frame | null;
  setServerFrame: (f: Frame | ((prev: Frame | null) => Frame | null) | null) => void;
  bookmarked: boolean;
  setBookmarked: (v: boolean) => void;
  /** True when the preset is server-hosted (id not bundled and not on local disk). */
  isServerFrame: boolean;
  /**
   * True when the preset bytes for this frame are available locally —
   * always true for bundled and on-disk user presets, and true for
   * server frames once their preset zip has been downloaded into the
   * cache. Drives the download badge + the gating of preset-dependent
   * actions on the detail screen.
   */
  isDownloaded: boolean;
  /** True while {@link download} is mid-flight. */
  downloading: boolean;
  /**
   * Force a download of the server preset bytes for the current frame.
   * Resolves once the file is on disk and {@link loaded} is populated.
   * Noop for bundled / local frames (already on disk) and when offline.
   */
  download: () => Promise<void>;
};

export function useFrameDetail({ presetId }: Args): FrameDetailData {
  const [loaded, setLoaded] = useState<LoadedPreset | null>(null);
  const [resolvedPath, setResolvedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bookmarked, setBookmarked] = useState(false);
  const [serverFrame, setServerFrameState] = useState<Frame | null>(null);
  const [downloading, setDownloading] = useState(false);
  // resolvedKind tracks the source we read the bytes from. Drives the
  // isServerFrame flag without re-running locatePreset on every render.
  const [resolvedKind, setResolvedKind] = useState<
    'bundled' | 'local' | 'server-cached' | null
  >(null);
  const user = useCurrentUser();
  const userId = user?.id ?? null;
  const online = useOnlineStatus();

  // A server frame is one whose id isn't bundled and isn't a local
  // archive. For an unresolved id (no local copy yet) we still treat
  // it as server when it isn't bundled — that matches the historical
  // behaviour of "show download button for unfamiliar ids".
  const isServerFrame = (() => {
    if (!presetId) return false;
    if (hasBundledPresetById(presetId)) return false;
    if (resolvedKind === 'local') return false;
    return true;
  })();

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
    if (!presetId) return;
    isBookmarked(presetId).then(setBookmarked);
  }, [presetId]);

  // Resolve preset bytes WITHOUT triggering a server download. The
  // shared locatePreset() handles the bundled / local / cached-server
  // branching; if it returns null, the user is on a server frame
  // whose bytes haven't been downloaded yet, so we stay in an
  // "ungrounded" state until the explicit download runs.
  useEffect(() => {
    if (!presetId) return;
    let cancelled = false;
    async function load() {
      try {
        const loc = await locatePreset(presetId!);
        if (cancelled || !loc) return;
        const result = await loadPreset(loc.path);
        if (cancelled) return;
        setResolvedPath(loc.path);
        setResolvedKind(loc.kind);
        setLoaded(result);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? '불러오기 실패');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetId]);

  const setServerFrame: FrameDetailData['setServerFrame'] = (f) => {
    if (typeof f === 'function') setServerFrameState(f as any);
    else setServerFrameState(f);
  };

  const download = useCallback(async () => {
    if (!presetId || !isServerFrame) return;
    if (resolvedPath) return; // already on disk
    if (downloading) return;
    setDownloading(true);
    try {
      const path = await resolveServerPresetUri(presetId);
      const result = await loadPreset(path);
      setResolvedPath(path);
      setResolvedKind('server-cached');
      setLoaded(result);
      // resolveServerPresetUri increments the server-side counter on a
      // cache miss; refresh the local stats so the chips update without
      // waiting for a re-fetch of the metadata.
      try {
        const fresh = await getFrame(presetId);
        setServerFrameState(fresh);
      } catch (err) {
        console.warn('useFrameDetail: stats refresh after download failed', err);
      }
    } catch (e: any) {
      setError(e?.message ?? '다운로드 실패');
      throw e;
    } finally {
      setDownloading(false);
    }
  }, [presetId, isServerFrame, resolvedPath, downloading]);

  const isDownloaded = !!resolvedPath;

  return {
    loaded,
    resolvedPath,
    error,
    serverFrame,
    setServerFrame,
    bookmarked,
    setBookmarked,
    isServerFrame,
    isDownloaded,
    downloading,
    download,
  };
}
