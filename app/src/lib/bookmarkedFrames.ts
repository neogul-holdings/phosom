// Resolve bookmark records into display-ready frames (name + thumbnail +
// router params). Lives outside bookmarks.ts so the storage module stays
// free of preset/filesystem concerns.

import {
  getFrame,
  hasCachedServerPreset,
  resolveServerPresetUri,
  withOfflineFallback,
} from '@/online';

import { BookmarkRecord, listBookmarks } from './bookmarks';
import { loadPreset } from './preset';
import { loadPresetById } from './presetSource';

export type BookmarkedFrame = {
  record: BookmarkRecord;
  name: string;
  thumbnailUri?: string;
  /** Router params — always {presetId}. */
  openParams: { presetId: string };
};

async function resolveServerBookmark(
  record: BookmarkRecord,
): Promise<BookmarkedFrame | null> {
  // Try the API first for fresh name + thumbnail, but fall back to
  // whatever we have cached on disk so offline bookmarks don't
  // disappear from the list.
  const frame = await withOfflineFallback(() => getFrame(record.presetId), null);
  if (frame) {
    return {
      record,
      name: frame.name,
      thumbnailUri: frame.thumbnailUrl,
      openParams: { presetId: record.presetId },
    };
  }
  if (!hasCachedServerPreset(record.presetId)) return null;
  // We have the bytes locally — unpack the cached preset just enough
  // to render the tile. resolveServerPresetUri returns the cached path
  // without touching the network when the file already exists.
  const path = await resolveServerPresetUri(record.presetId);
  const loaded = await loadPreset(path);
  return {
    record,
    name: loaded.preset.meta.name,
    thumbnailUri: loaded.thumbnailUri,
    openParams: { presetId: record.presetId },
  };
}

/**
 * Resolve a bookmark whose target is on disk (bundled or local user
 * preset). Both paths share the same shape — just unpack the loaded
 * preset for the tile fields. Server bookmarks with a populated
 * cache also flow through here implicitly via {@link loadPresetById}
 * picking the cached server path; the explicit
 * {@link resolveServerBookmark} above stays for the case where the
 * API is reachable and we want fresh metadata.
 */
async function resolveDiskBookmark(
  record: BookmarkRecord,
): Promise<BookmarkedFrame | null> {
  const loaded = await loadPresetById(record.presetId);
  if (!loaded) return null;
  return {
    record,
    name: loaded.preset.meta.name,
    thumbnailUri: loaded.thumbnailUri,
    openParams: { presetId: record.presetId },
  };
}

/** Load the full frame details for each bookmark, skipping any that fail. */
export async function listBookmarkedFrames(): Promise<BookmarkedFrame[]> {
  const records = await listBookmarks();
  const settled = await Promise.allSettled(
    records.map(async (record): Promise<BookmarkedFrame | null> => {
      if (record.kind === 'server') return resolveServerBookmark(record);
      // 'local' and 'bundled' both live on disk — the shared
      // loadPresetById resolver picks the right kind.
      return resolveDiskBookmark(record);
    }),
  );
  return settled
    .filter(
      (r): r is PromiseFulfilledResult<BookmarkedFrame> =>
        r.status === 'fulfilled' && r.value !== null,
    )
    .map((r) => r.value);
}
