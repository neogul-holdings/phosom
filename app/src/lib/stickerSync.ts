// One-shot pull from /api/v1/users/me/assets. Surfaces server-side
// stickers (PUBLIC + PRIVATE owned by the caller) into the local
// `user_stickers` table so a reinstall doesn't strand a user's
// published stickers on the server.
//
// Reconciliation strategy
// -----------------------
// For each remote asset:
//   - existing local row matched by `server_id` → skip (we already
//     know about it, possibly with locally-ingested bytes).
//   - no match → insert a remote-only row (asset_hash = NULL,
//     image_url filled). The rail renders that row from `image_url`
//     until the first canvas drop ingests the bytes content-
//     addressedly.
//
// Scope
// -----
// First page only this pass — the typical user has a handful of
// stickers, and stale entries below the first page can be pulled in
// by a focused refresh once we add pagination.
//
// Deletion-aware sync (purging local rows whose server PK no longer
// appears on the server) is intentionally deferred — the user just
// reinstalled and the worst that happens is a stale entry; an
// over-eager purge could nuke a working tile.
//
// The 5-step pipeline (anonymous → fetch → offline → iterate → log)
// lives in lib/syncRemoteCollection — this module just supplies the
// sticker-shaped fetcher / find / insert callbacks.

import {
  findUserStickerByServerId,
  insertRemoteOnlyUserSticker,
} from './assets/UserStickerStore';

import { syncRemoteCollection, type SyncResult } from '@/lib/syncRemoteCollection';
import { listMyAssets, type AssetItem } from '@/online';

const TAG = '[phosom:stickers]';
const PAGE_SIZE = 50;

export type StickerSyncResult = SyncResult;

/** Heuristic extension lift from the asset URL. Mirrors the helper in
 *  online/assets/download.ts but kept local so this module stays free
 *  of cross-online imports. Falls back to png. */
function extOfUrl(url: string): string {
  const cleaned = url.split(/[?#]/, 1)[0];
  const m = /\.([a-zA-Z0-9]{2,5})$/.exec(cleaned);
  return m ? m[1].toLowerCase() : 'png';
}

/**
 * Pull the signed-in user's server-side stickers and insert any not
 * yet known locally. Safe to call without a network connection (the
 * offline fallback resolves to a no-op) and without a session (returns
 * immediately when the user is anonymous).
 */
export async function syncRemoteStickers(): Promise<StickerSyncResult> {
  return syncRemoteCollection<AssetItem>({
    tag: TAG,
    pageSize: PAGE_SIZE,
    fetchPage: (p) => listMyAssets(p),
    findLocal: async (asset) => (await findUserStickerByServerId(asset.id)) != null,
    insertLocal: async (asset) => {
      await insertRemoteOnlyUserSticker({
        serverId: asset.id,
        imageUrl: asset.imageUrl,
        ext: extOfUrl(asset.imageUrl),
        // Server `AssetItem` doesn't currently carry `createdAt` on the
        // summary; fall back to "now" so newly-pulled entries sort to
        // the top of the rail (newest-first). Acceptable for a recovery
        // path — the user expects to see their stuff right away.
        createdAtMs: Date.now(),
      });
    },
  });
}
