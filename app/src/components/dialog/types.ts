// Shared dialog types. The DialogController is the imperative
// surface both the useDialog hook and the module-level
// getDialogController() access expose; they wrap the same in-memory
// queue so non-component callers (helpers in lib/) and components
// reach the same dialog stack.

export type AlertOpts = {
  title: string;
  message?: string;
  okText?: string;
};

export type ConfirmOpts = {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
};

export type ActionOption = {
  label: string;
  style?: 'default' | 'destructive';
};

export type ActionsOpts = {
  title?: string;
  message?: string;
  options: ActionOption[];
  cancelText?: string;
};

export type DialogController = {
  /** Show a single-button informational dialog. */
  alert(opts: AlertOpts): Promise<void>;
  /** Show a two-button confirmation; resolves true on confirm. */
  confirm(opts: ConfirmOpts): Promise<boolean>;
  /**
   * Show a list of options. Resolves the selected option's index, or
   * null if the user cancelled (taps cancel button or backdrop).
   */
  actions(opts: ActionsOpts): Promise<number | null>;
};
