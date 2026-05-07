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
import { resolveBundledPresetUri } from './bundledPresets';
import { presetPathOf } from './paths';
import { loadPreset } from './preset';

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

async function resolveLocalBookmark(
  record: BookmarkRecord,
): Promise<BookmarkedFrame | null> {
  const loaded = await loadPreset(presetPathOf(record.presetId));
  return {
    record,
    name: loaded.preset.meta.name,
    thumbnailUri: loaded.thumbnailUri,
    openParams: { presetId: record.presetId },
  };
}

async function resolveBundledBookmark(
  record: BookmarkRecord,
): Promise<BookmarkedFrame | null> {
  const path = await resolveBundledPresetUri(record.presetId);
  const loaded = await loadPreset(path);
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
      if (record.kind === 'local') return resolveLocalBookmark(record);
      if (record.kind === 'bundled') return resolveBundledBookmark(record);
      return null;
    }),
  );
  return settled
    .filter(
      (r): r is PromiseFulfilledResult<BookmarkedFrame> =>
        r.status === 'fulfilled' && r.value !== null,
    )
    .map((r) => r.value);
}
