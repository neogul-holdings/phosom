// Toast provider — same shape as DialogProvider. Owns a single-active
// queue, exposes the controller through both useToast() (component
// hook) and a module-level handle for non-component callers.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { setToastController } from '@/lib/toastController';

import { Toast } from './Toast';
import type { ToastController, ToastOpts } from './types';

type Pending = { id: number; opts: ToastOpts };

const ToastContext = createContext<ToastController | null>(null);

const DEFAULT_DURATION_MS = 2500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Pending | null>(null);
  const queueRef = useRef<Pending[]>([]);
  const idRef = useRef(0);

  const advance = useCallback(() => {
    setCurrent(queueRef.current.shift() ?? null);
  }, []);

  const show = useCallback((opts: ToastOpts) => {
    const p: Pending = { id: ++idRef.current, opts };
    setCurrent((prev) => {
      if (prev) {
        queueRef.current.push(p);
        return prev;
      }
      return p;
    });
  }, []);

  // Auto-dismiss the visible toast after its duration. The cleanup
  // covers both the natural timeout and the case where the queue
  // advances early (we don't currently expose manual dismiss, but the
  // pattern keeps the timer scoped to the shown toast).
  useEffect(() => {
    if (!current) return;
    const ms = current.opts.durationMs ?? DEFAULT_DURATION_MS;
    const handle = setTimeout(advance, ms);
    return () => clearTimeout(handle);
  }, [current, advance]);

  const controller = useMemo<ToastController>(() => ({ show }), [show]);

  useEffect(() => {
    setToastController(controller);
    return () => setToastController(null);
  }, [controller]);

  return (
    <ToastContext.Provider value={controller}>
      {children}
      {current && (
        <Toast
          key={current.id}
          message={current.opts.message}
          kind={current.opts.kind ?? 'info'}
        />
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastController {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast: ToastProvider not mounted');
  return ctx;
}
