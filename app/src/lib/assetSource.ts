// AssetSource — the only legal form for drawImage / takeCamera `source`.
//
// Invariant for the entire system (memory, JSON, zip, DB):
//   source is always "assets/<filename>"
//   <filename> is either
//     - "<64hex>.<ext>"  (content-addressed; matches HASH_RE)
//     - any non-slash basename (legacy)
//
// URI schemes (file://, http(s)://, data:, asset:) are NEVER stored on
// op.source. Resolution to a renderable URI happens only at render
// time via resolveAssetSource() — the result is computed, never
// persisted back to op state.
//
// This module is dependency-free so it can be imported from anywhere
// (including pure presetCodec) without pulling in filesystem code.

const ASSETS_PREFIX = 'assets/';
const HASH_RE = /^[0-9a-f]{64}\.[a-z0-9]{1,5}$/;
const FILENAME_RE = /^[^/]+$/;

/**
 * Branded string guaranteed to satisfy the assets/<filename> rule.
 * Construct via {@link asAssetSource} or {@link makeContentAddressedSource};
 * never cast a raw string.
 */
export type AssetSource = string & { readonly __brand: 'AssetSource' };

/** Type guard. True iff `s` matches the assets/<filename> rule. */
export function isAssetSource(s: string | undefined | null): s is AssetSource {
  if (!s) return false;
  if (!s.startsWith(ASSETS_PREFIX)) return false;
  const tail = s.slice(ASSETS_PREFIX.length);
  return HASH_RE.test(tail) || FILENAME_RE.test(tail);
}

/**
 * Assert and brand. Throws on anything that looks like a URI scheme or
 * has slashes inside the filename portion. Catch this at the boundary —
 * never silently fall through.
 */
export function asAssetSource(s: string): AssetSource {
  if (!isAssetSource(s)) {
    throw new Error(`Invalid AssetSource: ${JSON.stringify(s)}`);
  }
  return s as AssetSource;
}

/** Build a content-addressed source from a hash + ext (no validation on the inputs). */
export function makeContentAddressedSource(hash: string, ext: string): AssetSource {
  const lowerExt = ext.toLowerCase().replace(/^\./, '');
  return asAssetSource(`${ASSETS_PREFIX}${hash}.${lowerExt}`);
}

/**
 * Strip the "assets/" prefix to get the archive-relative filename. The
 * result is what packPreset uses as the zip entry key, and what
 * resolveAssetSource appends to extractDir.
 */
export function filenameOf(src: AssetSource): string {
  return src.slice(ASSETS_PREFIX.length);
}

/**
 * Hash portion of a content-addressed source, or null when the source
 * is a legacy basename. Used by AssetStore to pin/gc by hash without
 * re-parsing the prefix everywhere.
 */
export function hashOfAssetSource(src: AssetSource): string | null {
  const tail = filenameOf(src);
  if (!HASH_RE.test(tail)) return null;
  return tail.slice(0, 64);
}

/** True for sources whose filename is a 64-hex hash. */
export function isContentAddressedSource(src: AssetSource): boolean {
  return hashOfAssetSource(src) !== null;
}

/**
 * Migrate a legacy 'asset:<hash>.<ext>' string to the conformant
 * 'assets/<hash>.<ext>'. Used by the decode gate. Returns null when the
 * input is not a legacy asset: scheme — caller decides between
 * passthrough and reject.
 */
export function migrateLegacyAssetScheme(s: string): AssetSource | null {
  if (!s.startsWith('asset:')) return null;
  const tail = s.slice('asset:'.length);
  const candidate = `${ASSETS_PREFIX}${tail}`;
  if (!isAssetSource(candidate)) return null;
  return candidate as AssetSource;
}

export { ASSETS_PREFIX };
