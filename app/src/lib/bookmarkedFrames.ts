// Resolve bookmark records into display-ready frames (name + thumbnail +
// router params). Lives outside bookmarks.ts so the storage module stays
// free of preset/filesystem concerns.

import { getFrame } from '@/api/frames';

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
    records.map(async (record): Promise<BookmarkedFrame> => {
      if (record.kind === 'bundled' && !hasBundledPresetById(record.presetId)) {
        // Server-hosted frame. Read name/thumbnail from the API instead of
        // downloading and unpacking the preset — we only need display data
        // here; the full preset is fetched when the user opens the detail.
        const frame = await getFrame(record.presetId);
        return {
          key: bookmarkKey(record),
          record,
          name: frame.name,
          thumbnailUri: frame.thumbnailUrl,
          openParams: { presetId: record.presetId },
        };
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
    .filter((r): r is PromiseFulfilledResult<BookmarkedFrame> => r.status === 'fulfilled')
    .map((r) => r.value);
}
