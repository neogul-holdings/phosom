// One-shot startup chores for the asset subsystem:
//   - drop every leftover EditorScratch folder
//   - run gcAssets() so any orphans accumulated across runs get collected
// Safe to call multiple times.

import { disposeAllScratch } from './EditorScratch';
import { gcAssets } from './AssetStore';

let runOnce: Promise<void> | null = null;

export function runStartupAssetSweep(): Promise<void> {
  if (runOnce) return runOnce;
  runOnce = (async () => {
    try {
      disposeAllScratch();
    } catch (err) {
      console.warn('startup: disposeAllScratch failed', err);
    }
    try {
      const removed = await gcAssets();
      if (removed > 0) console.log(`startup: gc reclaimed ${removed} asset(s)`);
    } catch (err) {
      console.warn('startup: gcAssets failed', err);
    }
  })();
  return runOnce;
}
