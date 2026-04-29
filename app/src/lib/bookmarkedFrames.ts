// Resolve bookmark records into display-ready frames (name + thumbnail +
// router params). Lives outside bookmarks.ts so the storage module stays
// free of preset/filesystem concerns.

import {
  getFrame,
  hasCachedServerPreset,
  resolveServerPresetUri,
  withOfflineFallback,
} from '@/online';

import { BookmarkRecord, bookmarkKey, listBookmarks } from './bookmarks';
import { hasBundledPresetById, resolveBundledPresetUri } from './bundledPresets';
import { loadPreset } from './preset';

export type BookmarkedFrame = {
  key: string;
  record: BookmarkRecord;
  name: string;
  thumbnailUri?: string;
  openParams: { presetId?: string; presetPath?: string };
};

/** Load the full frame details for each bookmark, skipping any that fail. */
export async function listBookmarkedFrames(): Promise<BookmarkedFrame[]> {
  const records = await listBookmarks();
  const settled = await Promise.allSettled(
    records.map(async (record): Promise<BookmarkedFrame | null> => {
      if (record.kind === 'bundled' && !hasBundledPresetById(record.presetId)) {
        // Server-hosted frame. Try the API first for fresh name + thumbnail,
        // but fall back to whatever we have cached on disk so offline
        // bookmarks don't disappear from the list.
        const frame = await withOfflineFallback(() => getFrame(record.presetId), null);
        if (frame) {
          return {
            key: bookmarkKey(record),
            record,
            name: frame.name,
            thumbnailUri: frame.thumbnailUrl,
            openParams: { presetId: record.presetId },
          };
        }
        if (hasCachedServerPreset(record.presetId)) {
          // We have the bytes locally — unpack the cached preset just
          // enough to render the tile. resolveServerPresetUri returns
          // the cached path without touching the network when the file
          // already exists.
          const path = await resolveServerPresetUri(record.presetId);
          const loaded = await loadPreset(path);
          return {
            key: bookmarkKey(record),
            record,
            name: loaded.preset.meta.name,
            thumbnailUri: loaded.thumbnailUri,
            openParams: { presetId: record.presetId },
          };
        }
        // Nothing cached and no network — drop from the list silently.
        return null;
      }
      const path =
        record.kind === 'bundled'
          ? await resolveBundledPresetUri(record.presetId)
          : record.presetPath;
      const loaded = await loadPreset(path);
      return {
        key: bookmarkKey(record),
        record,
        name: loaded.preset.meta.name,
        thumbnailUri: loaded.thumbnailUri,
        openParams:
          record.kind === 'bundled'
            ? { presetId: record.presetId }
            : { presetPath: record.presetPath },
      };
    }),
  );
  return settled
    .filter(
      (r): r is PromiseFulfilledResult<BookmarkedFrame> =>
        r.status === 'fulfilled' && r.value !== null,
    )
    .map((r) => r.value);
}

