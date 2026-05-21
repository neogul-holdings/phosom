// Pure codec for .frame.preset archives — no filesystem access.
//
// Archive layout:
//   frame.json          preset metadata + operations
//   thumbnail.png       thumbnail rendering (optional)
//   assets/*            images referenced by drawImage ops
//
// FS-touching callers (preset.ts) read asset bytes, hand them here to
// zip up, and write the resulting bytes to disk. On load they reverse:
// read the archive bytes, decode, and dump entries back to disk.
//
// SOURCE INVARIANT: every drawImage / takeCamera op.source — anywhere
// in the system, including in-memory state, JSON, zip, and DB — must
// be of the form "assets/<filename>". URI schemes (file://, http(s),
// data:, asset:) are forbidden. The encode and decode gates here are
// the chokepoints that enforce the invariant at every archive boundary.

import JSZip from 'jszip';

import {
  type AssetSource,
  isAssetSource,
  migrateLegacyAssetScheme,
} from './assetSource';
import {
  type DrawImageOp,
  type Operation,
  type Preset,
  SCHEMA_VERSION,
  type TakeCameraOp,
  ensureCanvas,
  normalizeCameraSlots,
} from './operations';

export class PresetIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PresetIntegrityError';
  }
}

function maybeSourceOf(op: Operation): string | undefined {
  if (op.op === 'drawImage') return (op as DrawImageOp).source;
  if (op.op === 'takeCamera') return (op as TakeCameraOp).source;
  return undefined;
}

function withSource<T extends Operation>(op: T, src: AssetSource): T {
  return { ...op, source: src } as T;
}

/**
 * Decode-time normalization: legacy `asset:HASH.EXT` is rewritten to
 * `assets/HASH.EXT` so callers see one canonical form. Any other
 * non-conformant source (file://, http(s), data:) throws — those
 * should never have been written to a preset archive in the first
 * place.
 */
export function normalizePresetSources(preset: Preset): Preset {
  const ops = preset.operations.map((op) => {
    const src = maybeSourceOf(op);
    if (!src) return op;
    if (isAssetSource(src)) return op;
    const migrated = migrateLegacyAssetScheme(src);
    if (migrated) return withSource(op, migrated);
    throw new PresetIntegrityError(
      `Preset op ${op.id} has invalid source: ${JSON.stringify(src)}`,
    );
  });
  return { ...preset, operations: ops };
}

/**
 * Encode-time validation: every drawImage / takeCamera source must be
 * an AssetSource, and the corresponding bytes must be present in the
 * `assets` map. Self-inconsistent archives are not produced.
 */
function validateForEncode(preset: Preset, assets: Record<string, Uint8Array>): void {
  for (const op of preset.operations) {
    const src = maybeSourceOf(op);
    if (!src) continue;
    if (!isAssetSource(src)) {
      throw new PresetIntegrityError(
        `Preset op ${op.id} has invalid source for encode: ${JSON.stringify(src)}`,
      );
    }
    const archiveKey = `assets/${src.slice('assets/'.length)}`;
    if (!(archiveKey in assets)) {
      throw new PresetIntegrityError(
        `Preset op ${op.id} references ${src} but no asset bytes supplied`,
      );
    }
  }
}

export type EncodeInput = {
  preset: Preset;
  /** Asset bytes keyed by archive-relative name (e.g. "assets/foo.png"). */
  assets?: Record<string, Uint8Array>;
  /** Thumbnail bytes; when present the archive gets a thumbnail.png entry. */
  thumbnailBytes?: Uint8Array;
};

/**
 * Build a .frame.preset zip. Callers must pre-rewrite any local
 * drawImage `source` paths to an AssetSource ("assets/<filename>") and
 * supply the matching bytes in `assets`. Throws PresetIntegrityError
 * when the input would produce an inconsistent archive.
 *
 * The preset's `schemaVersion` and `updatedAt` are stamped in place.
 */
export async function encodePresetZip(input: EncodeInput): Promise<Uint8Array> {
  const zip = new JSZip();
  const preset = ensureCanvas(input.preset);
  const assets = input.assets ?? {};

  validateForEncode(preset, assets);

  for (const [archivePath, bytes] of Object.entries(assets)) {
    zip.file(archivePath, bytes);
  }
  if (input.thumbnailBytes) {
    zip.file('thumbnail.png', input.thumbnailBytes);
    preset.meta.thumbnail = 'thumbnail.png';
  }

  preset.meta.schemaVersion = SCHEMA_VERSION;
  preset.meta.updatedAt = Date.now();
  zip.file('frame.json', JSON.stringify(preset, null, 2));

  return zip.generateAsync({ type: 'uint8array' });
}

export type DecodedPreset = {
  preset: Preset;
  /** Non-frame.json entries (assets + thumbnail) keyed by archive path. */
  entries: Record<string, Uint8Array>;
};

/**
 * Parse a .frame.preset archive into its Preset + file entries.
 * Source values in operations are normalized to the canonical
 * AssetSource form before returning.
 */
export async function decodePresetZip(bytes: Uint8Array): Promise<DecodedPreset> {
  const zip = await JSZip.loadAsync(bytes);
  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('frame.json을 찾을 수 없어요');
  const rawPreset: Preset = JSON.parse(frameRaw);
  const preset = normalizeCameraSlots(normalizePresetSources(rawPreset));

  const entries: Record<string, Uint8Array> = {};
  const reads: Promise<void>[] = [];
  zip.forEach((relPath, entry) => {
    if (entry.dir) return;
    if (relPath === 'frame.json') return;
    reads.push(
      (async () => {
        entries[relPath] = await entry.async('uint8array');
      })(),
    );
  });
  await Promise.all(reads);
  return { preset, entries };
}

/** Quickly read just the frame.json from archive bytes (no asset extraction). */
export async function decodePresetMeta(bytes: Uint8Array): Promise<Preset> {
  const zip = await JSZip.loadAsync(bytes);
  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('frame.json을 찾을 수 없어요');
  const rawPreset = JSON.parse(frameRaw) as Preset;
  return normalizePresetSources(rawPreset);
}
