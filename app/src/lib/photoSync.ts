// One-shot pull from /api/v1/users/me/photos. Used by the mypage
// Photos tab focus effect to surface backups taken on other devices
// alongside locally-shot photos.
//
// Reconciliation strategy: query the local row by server_id; insert a
// "remote-only" row (filename = '') when no match exists. Existing
// local rows that already carry a server_id are left alone — the
// local file URI takes priority over the CDN URL on render.
//
// The 5-step pipeline (anonymous → fetch → offline → iterate → log)
// lives in lib/syncRemoteCollection — this module just supplies the
// photo-shaped fetcher / find / insert callbacks.

import { findByServerId, insertRemoteOnlyPhoto } from '@/lib/capturedPhotos';
import { syncRemoteCollection, type SyncResult } from '@/lib/syncRemoteCollection';
import { listMyPhotos, type Photo } from '@/online';

const TAG = '[phosom:photos]';
const PAGE_SIZE = 30;

export type { SyncResult } from '@/lib/syncRemoteCollection';

/**
 * Pull recent server-side photos and insert any not yet known
 * locally. Safe to call without a network connection (the offline
 * fallback resolves to a no-op result) and without a session
 * (returns immediately when the user is anonymous).
 */
export async function syncRemotePhotos(): Promise<SyncResult> {
  return syncRemoteCollection<Photo>({
    tag: TAG,
    pageSize: PAGE_SIZE,
    fetchPage: (p) => listMyPhotos(p),
    findLocal: async (photo) => (await findByServerId(photo.id)) != null,
    insertLocal: async (photo) => {
      await insertRemoteOnlyPhoto({
        serverId: photo.id,
        imageUrl: photo.imageUrl,
        frameTitle: photo.frameTitle,
        // Server `createdAt` is an ISO string. Coerce to ms so the
        // unified gallery sorts by the same numeric column as
        // locally-saved rows.
        createdAtMs: Date.parse(photo.createdAt) || Date.now(),
      });
    },
  });
}
