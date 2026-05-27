import { File } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';

import { hasBundledPresetById } from '@/lib/bundledPresets';
import { presetPathOf } from '@/lib/paths';
import { loadPreset, type LoadedPreset } from '@/lib/preset';
import { locatePreset } from '@/lib/presetSource';

import { useOnlineStatus } from '../../status/useOnlineStatus';
import { useCurrentUser } from '../../auth/session';
import { getFrame } from '../api';
import type { Frame } from '../types';
import { resolveServerPresetUri } from '../presetDownload';

type Args = {
  presetId?: string;
  /**
   * Pre-known `likedByMe` from the navigating listing. The main server's
   * detail endpoint (`GET /api/v1/frames/{shareId}`) doesn't carry the
   * isLiked flag, so the adapter sets it to null — without this seed,
   * the header heart would always render outlined on entry from a
   * listing even though the listing already knew the correct state.
   * Listings (home/explore/mypage) pass the value they had so the
   * detail page stays consistent with the screen the user came from.
   * Anonymous viewers and deep-link entries omit it; the heart starts
   * outlined and the first toggle reconciles against the server.
   */
  likedByMeSeed?: boolean;
};

const SHARE_ID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLikelyShareId(id: string): boolean {
  return SHARE_ID_REGEX.test(id);
}

export type FrameDetailData = {
  loaded: LoadedPreset | null;
  resolvedPath: string | null;
  error: string | null;
  /** Non-null when the server metadata fetch failed but the frame is still
      usable (preset may be on disk, or downloading is still available).
      Callers show a non-blocking inline banner rather than a full error page. */
  serverMetaError: string | null;
  serverFrame: Frame | null;
  setServerFrame: (f: Frame | ((prev: Frame | null) => Frame | null) | null) => void;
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
  /**
   * Clear the error and re-run the metadata + preset-resolve effects.
   * The error UI calls this so a transient failure doesn't force the
   * user to back out and re-enter the screen.
   */
  reload: () => void;
};

export function useFrameDetail({ presetId, likedByMeSeed }: Args): FrameDetailData {
  const [loaded, setLoaded] = useState<LoadedPreset | null>(null);
  const [resolvedPath, setResolvedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverFrame, setServerFrameState] = useState<Frame | null>(null);
  const [serverMetaError, setServerMetaError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  // Bumped by reload(); included in load-effect deps so the user can
  // retry a failed fetch without re-entering the screen.
  const [refreshKey, setRefreshKey] = useState(0);
  const user = useCurrentUser();
  const userId = user?.id ?? null;
  const online = useOnlineStatus();

  // A server frame is one whose id isn't bundled and doesn't have a
  // local user-preset archive on disk. The synchronous File.exists
  // check is deliberate — react state for "the file appeared" would
  // fight with the load-effect's resolution and add ordering
  // questions for callers reading isServerFrame on first render.
  //
  // UUID guard: after the main-server cutover, server frame ids are
  // always shareId UUIDs ("215d7ced-aa4b-…"); local user presets keep
  // the legacy "preset-…" prefix. Without this guard, deleting a local
  // preset moments before the screen unmounts leaves File.exists ===
  // false, so the metadata effect tries getFrame(presetId) — and the
  // backend rejects the non-UUID path with 400 C004. Filtering by
  // shape keeps the noise out.
  const isServerFrame = (() => {
    if (!presetId) return false;
    if (hasBundledPresetById(presetId)) return false;
    if (new File(presetPathOf(presetId)).exists) return false;
    if (!isLikelyShareId(presetId)) return false;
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
    setServerMetaError(null);
    let cancelled = false;
    console.log(`[phosom:frames] detail fetch shareId=${presetId}`);
    getFrame(presetId)
      .then((f) => {
        if (!cancelled) {
          console.log(
            `[phosom:frames] detail ok shareId=${presetId} serverId=${f.serverId} owner=${f.owner.id}`,
          );
          setServerMetaError(null);
          // Seed likedByMe from the navigating listing (see Args doc).
          // We only override when the seed exists — anonymous viewers
          // and deep-link entries leave it null and the heart starts
          // outlined.
          const seeded =
            likedByMeSeed !== undefined ? { ...f, likedByMe: likedByMeSeed } : f;
          setServerFrameState(seeded);
        }
      })
      .catch((err) => {
        console.warn(`[phosom:frames] detail fetch failed shareId=${presetId}`, err);
        if (!cancelled) {
          setServerMetaError('서버 정보를 불러오지 못했습니다. 좋아요·다운로드 수가 표시되지 않을 수 있습니다.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [presetId, isServerFrame, userId, online, refreshKey, likedByMeSeed]);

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
        setLoaded(result);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? '불러오기 실패');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [presetId, refreshKey]);

  const reload = useCallback(() => {
    setError(null);
    setRefreshKey((k) => k + 1);
  }, []);

  const setServerFrame: FrameDetailData['setServerFrame'] = (f) => {
    if (typeof f === 'function') setServerFrameState(f as any);
    else setServerFrameState(f);
  };

  const download = useCallback(async () => {
    if (!presetId || !isServerFrame) return;
    if (resolvedPath) return; // already on disk
    if (downloading) return;
    setDownloading(true);
    console.log(`[phosom:download] download requested shareId=${presetId}`);
    try {
      const path = await resolveServerPresetUri(presetId);
      const result = await loadPreset(path);
      setResolvedPath(path);
      setLoaded(result);
      console.log(`[phosom:download] download done shareId=${presetId}`);
      // The legacy test server exposed a /download counter that the
      // detail screen refreshed here. The main server has neither the
      // counter nor a refresh-trigger reason — we only fetch detail
      // again on explicit screen events, not after a successful cache
      // populate.
    } catch (e: any) {
      console.warn(`[phosom:download] download failed shareId=${presetId}`, e);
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
    serverMetaError,
    serverFrame,
    setServerFrame,
    isServerFrame,
    isDownloaded,
    downloading,
    download,
    reload,
  };
}
