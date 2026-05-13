// Generic one-shot pull workflow shared by every "rehydrate the local
// SQLite mirror from the user's server-side collection" path
// (photoSync, stickerSync, ...).
//
// The pipeline is identical across collections:
//   1. anonymous gate     — bail if not signed in
//   2. fetch first page   — withOfflineFallback so missing network → no-op
//   3. offline gate       — bail if the fetcher resolved to null
//   4. iterate items      — findLocal: skip if already known, else insertLocal
//   5. summary log        — fetched / inserted / skipped / hasMore
//
// Only the per-domain pieces vary:
//   - tag / pageSize     (logging + paging window)
//   - fetchPage          (which endpoint)
//   - findLocal          (does this server row already exist locally?)
//   - insertLocal        (write a remote-only row, mapping server fields
//                         → local schema; this is where domain quirks
//                         like Date.parse(createdAt) or extOfUrl live)
//
// Callers stay short and domain-focused — see lib/photoSync.ts and
// lib/stickerSync.ts for the two consumers.

import { isSignedIn, withOfflineFallback } from '@/online';

export type SyncResult = {
  fetched: number;
  inserted: number;
  skipped: number;
};

export type SyncRemoteCollectionArgs<TItem> = {
  /** Log tag, e.g. '[phosom:photos]'. Used for every line this helper emits. */
  tag: string;
  /** First-page size sent to the server. */
  pageSize: number;
  /** Fetch a page. Should already speak the project's auth + adapter convention. */
  fetchPage: (params: { page: number; size: number }) => Promise<{
    items: TItem[];
    hasMore: boolean;
  }>;
  /** Resolve true when a row for this server item already exists locally. */
  findLocal: (item: TItem) => Promise<boolean>;
  /** Insert a remote-only mirror row for this server item. */
  insertLocal: (item: TItem) => Promise<void>;
};

/**
 * Pull the first page of a server-side collection and insert any rows
 * that aren't yet mirrored locally. Safe to call without a network
 * connection (offline fallback resolves to a no-op) and without a
 * session (returns immediately when anonymous).
 */
export async function syncRemoteCollection<TItem>(
  args: SyncRemoteCollectionArgs<TItem>,
): Promise<SyncResult> {
  const { tag, pageSize, fetchPage, findLocal, insertLocal } = args;

  if (!(await isSignedIn())) {
    console.log(`${tag} sync skipped reason=anonymous`);
    return { fetched: 0, inserted: 0, skipped: 0 };
  }
  console.log(`${tag} sync start size=${pageSize}`);
  const page = await withOfflineFallback(
    () => fetchPage({ page: 0, size: pageSize }),
    null,
  );
  if (!page) {
    console.log(`${tag} sync skipped reason=offline`);
    return { fetched: 0, inserted: 0, skipped: 0 };
  }
  let inserted = 0;
  let skipped = 0;
  for (const item of page.items) {
    if (await findLocal(item)) {
      skipped += 1;
      continue;
    }
    await insertLocal(item);
    inserted += 1;
  }
  console.log(
    `${tag} sync ok fetched=${page.items.length} inserted=${inserted} skipped=${skipped} hasMore=${page.hasMore}`,
  );
  return { fetched: page.items.length, inserted, skipped };
}
