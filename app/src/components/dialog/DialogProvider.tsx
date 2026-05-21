// Single provider that hosts the queue + renders the active dialog.
//
// Two consumers reach the same controller:
//   - useDialog() inside React components reads the context.
//   - getDialogController() in lib helpers reads a module-level
//     singleton the provider sets on mount. This lets non-component
//     code (helpers, async flows) raise dialogs without prop drilling.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { setDialogController } from '@/lib/dialogController';

import { ActionsDialog, ConfirmDialog, MessageDialog } from './Dialogs';
import type {
  ActionsOpts,
  AlertOpts,
  ConfirmOpts,
  DialogController,
} from './types';

type Pending =
  | { kind: 'alert'; opts: AlertOpts; resolve: () => void }
  | { kind: 'confirm'; opts: ConfirmOpts; resolve: (ok: boolean) => void }
  | { kind: 'actions'; opts: ActionsOpts; resolve: (idx: number | null) => void };

const DialogContext = createContext<DialogController | null>(null);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Pending | null>(null);
  const queueRef = useRef<Pending[]>([]);

  const advance = useCallback(() => {
    setCurrent(queueRef.current.shift() ?? null);
  }, []);

  const enqueue = useCallback((p: Pending) => {
    setCurrent((prev) => {
      if (prev) {
        queueRef.current.push(p);
        return prev;
      }
      return p;
    });
  }, []);

  const controller = useMemo<DialogController>(
    () => ({
      alert: (opts) => new Promise<void>((resolve) => enqueue({ kind: 'alert', opts, resolve })),
      confirm: (opts) =>
        new Promise<boolean>((resolve) => enqueue({ kind: 'confirm', opts, resolve })),
      actions: (opts) =>
        new Promise<number | null>((resolve) => enqueue({ kind: 'actions', opts, resolve })),
    }),
    [enqueue],
  );

  useEffect(() => {
    setDialogController(controller);
    return () => setDialogController(null);
  }, [controller]);

  return (
    <DialogContext.Provider value={controller}>
      {children}
      {current?.kind === 'alert' && (
        <MessageDialog
          {...current.opts}
          onDismiss={() => {
            current.resolve();
            advance();
          }}
        />
      )}
      {current?.kind === 'confirm' && (
        <ConfirmDialog
          {...current.opts}
          onConfirm={() => {
            current.resolve(true);
            advance();
          }}
          onCancel={() => {
            current.resolve(false);
            advance();
          }}
        />
      )}
      {current?.kind === 'actions' && (
        <ActionsDialog
          {...current.opts}
          onSelect={(idx) => {
            current.resolve(idx);
            advance();
          }}
          onCancel={() => {
            current.resolve(null);
            advance();
          }}
        />
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogController {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog: DialogProvider not mounted');
  return ctx;
}
