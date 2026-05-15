// Encapsulates the data domains the mypage screen reads from
// (local frames, captured photos, server photos sync) plus the
// focus-driven refresh wiring. Owning all of this in one hook keeps
// the route component view-only and makes the ref patterns that
// guard against re-render churn auditable in one place.
//
// Callback identity rule
// ----------------------
// The route's `myFramesRefresh` (returned by useInfiniteFrameQuery) is
// a fresh function on every render — using it directly in the focus
// effect's dep list would re-fire the effect on every photos/frames
// state churn and double-trigger /users/me/photos. We mirror it through
// a ref so the focus-effect dep list only reacts to session/online flips.
//
// Mid-flight guard
// ----------------
// `syncingRef` prevents a second photos sync from starting while one is
// still in flight (rapid tab switches). If a sync is already running, we
// just refresh from the local DB so the UI catches any rows that landed
// during this focus.

import { File } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import { Dispatch, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';

import { CapturedPhotoRecord, listCapturedPhotos } from '@/lib/capturedPhotos';
import { presetThumbnailCachePath } from '@/lib/paths';
import { syncRemotePhotos } from '@/lib/photoSync';
import { reconcileIndex } from '@/lib/presetIndex';

export type LocalFrame = { presetId: string; name: string; thumbnailUri?: string };

function thumbnailUriFor(presetId: string): string | undefined {
  const path = presetThumbnailCachePath(presetId);
  return new File(path).exists ? path : undefined;
}

export type MyPageDataState = {
  localFrames: LocalFrame[];
  photos: CapturedPhotoRecord[];
  /** Re-read local preset_index, refresh localFrames, return the new list
      (caller can look up the freshly-imported preset by id). */
  reloadLocalFrames: () => Promise<LocalFrame[]>;
  /** Optimistic-update hooks for the route's delete/backup handlers. */
  setPhotos: Dispatch<SetStateAction<CapturedPhotoRecord[]>>;
  setLocalFrames: Dispatch<SetStateAction<LocalFrame[]>>;
};

type Args = {
  /** True when the server-side myFrames list should be refreshed on focus
      (i.e. user is signed in AND online). When false the hook still
      reloads local-only data so the screen stays usable offline. */
  enabled: boolean;
  /** `useInfiniteFrameQuery(mine:*).refresh`. Mirrored through a ref so
      the effect dep list ignores its identity churn. */
  myFramesRefresh: () => void;
  /** `useInfiniteFrameQuery(liked:*).refresh`. Mirrored through a ref
      so the focus effect can refresh the 좋아요 grid without
      subscribing to its identity churn. */
  likedFramesRefresh: () => void;
  /** `useInfiniteAssetQuery(mine-assets:*).refresh`. Without this the
      sticker tab stayed stale after a new publish — the tab navigator
      never unmounts mypage so the asset query's initial fetch never
      re-fired until the app was relaunched. */
  myAssetsRefresh: () => void;
};

export function useMyPageData({
  enabled,
  myFramesRefresh,
  likedFramesRefresh,
  myAssetsRefresh,
}: Args): MyPageDataState {
  const [localFrames, setLocalFrames] = useState<LocalFrame[]>([]);
  const [photos, setPhotos] = useState<CapturedPhotoRecord[]>([]);

  const reloadLocalFrames = useCallback(async () => {
    const entries = await reconcileIndex();
    const next = entries.map((e) => ({
      presetId: e.presetId,
      name: e.name,
      thumbnailUri: thumbnailUriFor(e.presetId),
    }));
    setLocalFrames(next);
    return next;
  }, []);

  const refreshFramesRef = useRef(myFramesRefresh);
  const refreshLikesRef = useRef(likedFramesRefresh);
  const refreshAssetsRef = useRef(myAssetsRefresh);
  useEffect(() => {
    refreshFramesRef.current = myFramesRefresh;
    refreshLikesRef.current = likedFramesRefresh;
    refreshAssetsRef.current = myAssetsRefresh;
  });

  const syncingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      reloadLocalFrames();
      // Reconcile with the server first when possible so any photos
      // backed up on another device land in the table before we read
      // it for display. The sync is best-effort — a network failure
      // resolves to a no-op so the gallery still loads.
      const runSync = !syncingRef.current;
      if (runSync) {
        syncingRef.current = true;
        void syncRemotePhotos()
          .catch((err) => console.warn('[phosom:photos] sync failed', err))
          .finally(() => {
            syncingRef.current = false;
            listCapturedPhotos().then(setPhotos);
          });
      } else {
        // A sync is already in flight; just refresh from the local DB
        // so the UI catches any rows that landed during this focus.
        listCapturedPhotos().then(setPhotos);
      }
      // The server-frame / liked-frame / mine-assets lists are owned by
      // their respective hooks; refresh them here so deletions, new
      // likes, or freshly-published stickers from elsewhere surface on
      // focus instead of waiting for an app relaunch.
      if (enabled) {
        refreshFramesRef.current();
        refreshLikesRef.current();
        refreshAssetsRef.current();
      }
    }, [reloadLocalFrames, enabled]),
  );

  return {
    localFrames,
    photos,
    reloadLocalFrames,
    setPhotos,
    setLocalFrames,
  };
}
