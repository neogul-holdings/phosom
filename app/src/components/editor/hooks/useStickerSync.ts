// One-shot rehydration of server-published stickers on editor entry.
//
// After an app reinstall the local user_stickers table is empty, but
// the user's previously-published stickers still live on the server.
// The pull restores them as remote-only rows so the rail surfaces them
// again. The returned bumper is merged into the StickerTool refresh
// key so the rail re-reads from SQLite once sync completes.

import { useEffect, useState } from 'react';

import { syncRemoteStickers } from '@/lib/stickerSync';

export function useStickerSync(): number {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    console.log('[phosom:stickers] editor mount — running sync');
    syncRemoteStickers()
      .then((r) => {
        if (cancelled) return;
        if (r.inserted > 0) {
          console.log(
            `[phosom:stickers] editor sync inserted=${r.inserted}, bumping rail`,
          );
          setTick((t) => t + 1);
        }
      })
      .catch((e) => console.warn('[phosom:stickers] editor sync failed', e));
    return () => {
      cancelled = true;
    };
  }, []);

  return tick;
}
