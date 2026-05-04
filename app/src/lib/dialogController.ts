// Module-level handle to the mounted DialogProvider's controller.
// Lets non-component callers (lib helpers, async flows) raise dialogs
// without threading a hook through every layer.
//
// The provider sets this on mount and clears it on unmount; helpers
// that fire before the provider mounts will throw a clear error
// instead of swallowing the call.

import type { DialogController } from '@/components/dialog/types';

let current: DialogController | null = null;

export function setDialogController(c: DialogController | null): void {
  current = c;
}

export function getDialogController(): DialogController {
  if (!current) {
    throw new Error('Dialog controller not mounted. Did you forget <DialogProvider>?');
  }
  return current;
}
