// Module-level handle to the mounted ToastProvider's controller.
// Mirrors dialogController.ts so non-component callers can post
// toasts without prop drilling.

import type { ToastController } from '@/components/toast/types';

let current: ToastController | null = null;

export function setToastController(c: ToastController | null): void {
  current = c;
}

export function getToastController(): ToastController {
  if (!current) {
    throw new Error('Toast controller not mounted. Did you forget <ToastProvider>?');
  }
  return current;
}
