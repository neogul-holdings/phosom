// Pure codec for .frame.preset archives — no filesystem access.
//
// Archive layout:
//   frame.json          preset metadata + operations
//   thumbnail.png       thumbnail rendering (optional)
//   assets/*            images referenced by drawImage ops
//
// FS-touching callers (preset.ts) read asset bytes, hand them here to zip up,
// and write the resulting bytes to disk. On load they reverse: read the
// archive bytes, decode, and dump entries back to disk.

import JSZip from 'jszip';

import { Preset, SCHEMA_VERSION, ensureCanvas } from './operations';

export async function bytesToBase64(bytes: Uint8Array): Promise<string> {
  // React Native btoa exists via the polyfill, but chunking avoids stack overflow.
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  // eslint-disable-next-line no-undef
  return global.btoa ? global.btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
}

export async function base64ToUint8(b64: string): Promise<Uint8Array> {
  // eslint-disable-next-line no-undef
  const bin = global.atob ? global.atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type EncodeInput = {
  preset: Preset;
  /** Asset bytes keyed by archive-relative name (e.g. "assets/foo.png"). */
  assets?: Record<string, Uint8Array>;
  /** Thumbnail bytes; when present the archive gets a thumbnail.png entry. */
  thumbnailBytes?: Uint8Array;
};

/**
 * Build a .frame.preset zip. Callers must pre-rewrite any local drawImage
 * `source` paths to "assets/<name>" archive keys and supply the matching
 * bytes in `assets`; this function doesn't touch the filesystem.
 *
 * The preset's `schemaVersion` and `updatedAt` are stamped in place.
 */
export async function encodePresetZip(input: EncodeInput): Promise<Uint8Array> {
  const zip = new JSZip();
  const preset = ensureCanvas(input.preset);

  for (const [archivePath, bytes] of Object.entries(input.assets ?? {})) {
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

/** Parse a .frame.preset archive into its Preset + file entries. */
export async function decodePresetZip(bytes: Uint8Array): Promise<DecodedPreset> {
  const zip = await JSZip.loadAsync(bytes);
  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('frame.json을 찾을 수 없어요');
  const preset: Preset = JSON.parse(frameRaw);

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
  return JSON.parse(frameRaw) as Preset;
}
