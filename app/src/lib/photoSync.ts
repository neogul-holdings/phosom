// One-shot pull from /api/v1/users/me/photos. Used by the mypage
// Photos tab focus effect to surface backups taken on other devices
// alongside locally-shot photos.
//
// Reconciliation strategy: query the local row by server_id; insert a
// "remote-only" row (filename = '') when no match exists. Existing
// local rows that already carry a server_id are left alone — the
// local file URI takes priority over the CDN URL on render.
//
// Scope: first page only this MR. Pagination + deletion-aware sync
// (purging local rows whose server PK no longer appears) is a
// follow-up.

import { findByServerId, insertRemoteOnlyPhoto } from '@/lib/capturedPhotos';
import { isSignedIn, listMyPhotos, withOfflineFallback } from '@/online';

const TAG = '[phosom:photos]';
const PAGE_SIZE = 30;

export type SyncResult = {
  fetched: number;
  inserted: number;
};

/**
 * Pull recent server-side photos and insert any not yet known
 * locally. Safe to call without a network connection (the offline
 * fallback resolves to a no-op result) and without a session
 * (returns immediately when the user is anonymous).
 */
export async function syncRemotePhotos(): Promise<SyncResult> {
  if (!(await isSignedIn())) {
    return { fetched: 0, inserted: 0 };
  }
  const page = await withOfflineFallback(
    () => listMyPhotos({ page: 0, size: PAGE_SIZE }),
    null,
  );
  if (!page) {
    console.log(`${TAG} sync skipped (offline)`);
    return { fetched: 0, inserted: 0 };
  }
  let inserted = 0;
  for (const photo of page.items) {
    const existing = await findByServerId(photo.id);
    if (existing) continue;
    await insertRemoteOnlyPhoto({
      serverId: photo.id,
      imageUrl: photo.imageUrl,
      frameTitle: photo.frameTitle,
      // Server `createdAt` is an ISO string. Coerce to ms so the
      // unified gallery sorts by the same numeric column as
      // locally-saved rows.
      createdAtMs: Date.parse(photo.createdAt) || Date.now(),
    });
    inserted += 1;
  }
  console.log(
    `${TAG} sync ok fetched=${page.items.length} inserted=${inserted}`,
  );
  return { fetched: page.items.length, inserted };
}
