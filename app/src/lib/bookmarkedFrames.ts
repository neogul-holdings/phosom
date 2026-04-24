// Resolve bookmark records into display-ready frames (name + thumbnail +
// router params). Lives outside bookmarks.ts so the storage module stays
// free of preset/filesystem concerns.

import { BookmarkRecord, bookmarkKey, listBookmarks } from './bookmarks';
import { resolveBundledPresetUri } from './bundledPresets';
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
