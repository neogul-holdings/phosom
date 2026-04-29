// JS surface for the on-device background-removal module.
//
// All work happens natively (see expo.modules.bgremover). This file
// sets up the typed bridge, exposes a friendly removeBackground()
// helper that subscribes to onProgress for the lifetime of the call,
// and re-exports types so callers can spell BgRemoverState.

import { EventEmitter, requireNativeModule } from 'expo-modules-core';

const Native = requireNativeModule('BgRemover');

export type BgRemoverProgress =
  | { stage: 'checkingModel' }
  | { stage: 'downloading'; percent: number; downloadedBytes: number; totalBytes: number | null }
  | { stage: 'modelReady' }
  | { stage: 'inferring' }
  | { stage: 'composing' };

export type BgRemoverResult = {
  uri: string;
  width: number;
  height: number;
};

type BgRemoverEvents = {
  onProgress: (state: BgRemoverProgress) => void;
};

const emitter = new EventEmitter<BgRemoverEvents>(Native);

/**
 * Run RMBG 1.4 over the image at `sourceUri`. The first call downloads
 * the model (a few hundred MB on a cold device) before inference, so
 * callers should subscribe to `onProgress` to render a status UI.
 *
 * The progress subscription is automatically released when the
 * promise settles.
 */
export async function removeBackground(
  sourceUri: string,
  onProgress?: (state: BgRemoverProgress) => void,
): Promise<BgRemoverResult> {
  const sub = onProgress
    ? emitter.addListener('onProgress', onProgress)
    : null;
  try {
    return await Native.removeBackground(sourceUri);
  } finally {
    sub?.remove();
  }
}

/**
 * Pre-create the OrtSession so the first user-visible inference
 * doesn't pay setup cost. Safe to call multiple times.
 */
export function warmUp(): Promise<void> {
  return Native.warmUp();
}

/**
 * Drop the cached session. Useful when the editor unmounts and we
 * want to free GPU/RAM proactively.
 */
export function dispose(): Promise<void> {
  return Native.dispose();
}
