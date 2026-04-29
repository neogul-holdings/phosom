// Background-fetch the bytes for bookmarked server frames so they're
// available offline. Best-effort: failures are swallowed (the next
// open will retry through the normal path) and the work is throttled
// to one frame at a time so we don't saturate the radio.

import { listBookmarks } from '@/lib/bookmarks';
import { hasBundledPresetById } from '@/lib/bundledPresets';

import { OnlineStatus } from '../status/OnlineStatus';
import { hasCachedServerPreset, resolveServerPresetUri } from './presetDownload';

let inFlight: Promise<void> | null = null;

/**
 * Walk the bookmark list and download any server-hosted frames that
 * aren't yet cached. Cheap to call repeatedly: if we already have the
 * bytes we skip; if a download is already running we share it; if
 * we're offline we bail. Safe to fire from screen focus or app launch.
 */
export function prefetchBookmarkedServerFrames(): Promise<void> {
  if (inFlight) return inFlight;
  if (OnlineStatus.isOffline()) return Promise.resolve();
  inFlight = (async () => {
    try {
      const records = await listBookmarks();
      const targets = records
        .filter(
          (r): r is Extract<typeof r, { kind: 'bundled' }> =>
            r.kind === 'bundled' && !hasBundledPresetById(r.presetId),
        )
        .map((r) => r.presetId)
        .filter((id) => !hasCachedServerPreset(id));

      // Sequential rather than Promise.all — bookmark lists can grow,
      // and the user's foreground actions should keep priority on the
      // network. A single failure aborts the rest of the run; the next
      // tick (focus / probe) will pick up where we left off.
      for (const id of targets) {
        if (OnlineStatus.isOffline()) break;
        try {
          await resolveServerPresetUri(id);
        } catch (e) {
          console.warn('prefetch: failed for', id, e);
          break;
        }
      }
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
