// AssetSource → renderable file URI.
//
// This is the ONLY place that turns an op.source into something a
// component can hand to <Image> / Skia. The resolved URI is a computed
// value — callers must never write it back to op.source. Keeping the
// scheme-laden URI out of preset state is what makes the
// "assets/<filename>" invariant hold across memory / JSON / zip / DB.
//
// Resolution order:
//   1) Content-addressed (<hash>.<ext>) → AssetStore path if the file
//      exists. This is the dedup-friendly fast path.
//   2) Archive extract dir (extractDir/assets/<filename>). Always
//      written by loadPreset, so this should be a reliable fallback.
//   3) Bundled module override, when callers supply one (e.g. the
//      starter templates ship inside the apk).
//
// Throws when nothing resolves — silent miss is exactly the failure
// mode this whole effort exists to eliminate.

import { File } from 'expo-file-system';

import { ASSETS_DIR } from './assets/AssetStore';
import {
  type AssetSource,
  filenameOf,
  isContentAddressedSource,
} from './assetSource';

export type ResolveCtx = {
  /**
   * Directory where the preset's zip was extracted. Required when the
   * source is not in the local AssetStore — the archive copy is the
   * authoritative fallback.
   */
  extractDir?: string;
  /**
   * Optional overrides keyed by AssetSource string. Used by bundled
   * presets where the asset bytes live behind a require() module
   * resolved to a localUri at runtime, rather than under any of the
   * standard directories.
   */
  overrides?: Record<string, string>;
};

export class AssetResolveError extends Error {
  constructor(public readonly src: AssetSource, message: string) {
    super(message);
    this.name = 'AssetResolveError';
  }
}

/** Compute a file:// URI for the given AssetSource. Never persists. */
export function resolveAssetSource(src: AssetSource, ctx: ResolveCtx = {}): string {
  if (ctx.overrides && ctx.overrides[src]) {
    return ctx.overrides[src];
  }

  const filename = filenameOf(src);

  if (isContentAddressedSource(src)) {
    const storePath = `${ASSETS_DIR}${filename}`;
    if (new File(storePath).exists) return storePath;
  }

  if (ctx.extractDir) {
    const extractPath = `${ctx.extractDir}assets/${filename}`;
    if (new File(extractPath).exists) return extractPath;
  }

  throw new AssetResolveError(
    src,
    `Cannot resolve ${src}: not in AssetStore` +
      (ctx.extractDir ? ' and not in extract dir' : ' (no extractDir provided)'),
  );
}

/**
 * Like {@link resolveAssetSource} but returns null instead of throwing
 * when nothing matches. Use only at boundaries that already handle the
 * miss case (e.g. a thumbnail with a fallback placeholder).
 */
export function tryResolveAssetSource(
  src: AssetSource,
  ctx: ResolveCtx = {},
): string | null {
  try {
    return resolveAssetSource(src, ctx);
  } catch (err) {
    if (err instanceof AssetResolveError) return null;
    throw err;
  }
}
