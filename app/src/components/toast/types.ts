// Toast types. Toasts are transient, non-blocking notifications used
// for success / info messages where forcing the user to acknowledge a
// modal dialog would be heavy-handed.

export type ToastKind = 'info' | 'success' | 'error';

export type ToastOpts = {
  message: string;
  kind?: ToastKind;
  /** Auto-dismiss duration in ms. Defaults to 2500. */
  durationMs?: number;
};

export type ToastController = {
  show(opts: ToastOpts): void;
};
