// Browser pack/load for .frame.preset zip archives. Mirrors the layout
// used by the RN app (frame.json + thumbnail.png + assets/*).
//
// Browser differences from RN:
// - `source` on in-memory ops stores a blob: URL instead of file:// path.
// - Assets are kept as Blobs in a Map so pack() can re-embed without
//   re-fetching.

import JSZip from 'jszip';

import {
  SCHEMA_VERSION,
  type DrawImageOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
} from './operations';
import { resizeBlobForOp } from './resizeAsset';

export type AssetMap = Map<string, Blob>;

export type LoadedPreset = {
  preset: Preset;
  resolvedOperations: Operation[];
  thumbnailUrl?: string;
  assets: AssetMap;
};

/** Read a File / Blob and return a parsed, URL-resolved preset. */
export async function loadPreset(file: Blob): Promise<LoadedPreset> {
  const zip = await JSZip.loadAsync(file);
  const frameRaw = await zip.file('frame.json')?.async('string');
  if (!frameRaw) throw new Error('Missing frame.json in preset');
  const preset: Preset = JSON.parse(frameRaw);

  const assets: AssetMap = new Map();
  const blobUrls = new Map<string, string>();

  const entries: Promise<void>[] = [];
  zip.forEach((relPath, entry) => {
    if (entry.dir) return;
    if (relPath === 'frame.json') return;
    entries.push(
      (async () => {
        const blob = await entry.async('blob');
        assets.set(relPath, blob);
        blobUrls.set(relPath, URL.createObjectURL(blob));
      })(),
    );
  });
  await Promise.all(entries);

  const thumbnailUrl = preset.meta.thumbnail
    ? blobUrls.get(preset.meta.thumbnail)
    : undefined;

  const resolvedOperations: Operation[] = preset.operations.map((op) => {
    if (op.op === 'drawImage' || op.op === 'takeCamera') {
      const src = (op as DrawImageOp | TakeCameraOp).source;
      if (src && src.startsWith('assets/') && blobUrls.has(src)) {
        return { ...op, source: blobUrls.get(src) } as Operation;
      }
    }
    return op;
  });

  return { preset, resolvedOperations, thumbnailUrl, assets };
}

export type PackInput = {
  preset: Preset;
  /** Map from blob: URL → archive path + blob, for in-editor assets. */
  assetsByBlobUrl: Map<string, { archivePath: string; blob: Blob }>;
  /** Optional thumbnail blob to embed as thumbnail.png. */
  thumbnail?: Blob;
};

/** Build a .frame.preset Blob from the given preset + assets. */
export async function packPreset(input: PackInput): Promise<Blob> {
  const zip = new JSZip();
  const preset: Preset = JSON.parse(JSON.stringify(input.preset));

  // Rewrite drawImage/takeCamera sources: blob: URLs → assets/<name>.
  // Each blob is downscaled to twice its display rectangle and the
  // archive path's extension is updated to match the chosen format.
  const usedNames = new Set<string>();
  for (const op of preset.operations) {
    if (op.op !== 'drawImage' && op.op !== 'takeCamera') continue;
    const drawOp = op as DrawImageOp | TakeCameraOp;
    const src = drawOp.source;
    if (!src) continue;
    if (src.startsWith('assets/')) continue;
    if (/^(https?:|data:)/.test(src)) continue;
    const entry = input.assetsByBlobUrl.get(src);
    if (!entry) continue;

    const resized = await resizeBlobForOp(entry.blob, drawOp);
    const baseName = entry.archivePath.replace(/^assets\//, '').replace(/\.[^./]+$/, '');
    let archivePath = `assets/${baseName}.${resized.ext}`;
    let suffix = 1;
    while (usedNames.has(archivePath)) {
      archivePath = `assets/${baseName}-${suffix}.${resized.ext}`;
      suffix += 1;
    }
    usedNames.add(archivePath);
    zip.file(archivePath, resized.blob);
    drawOp.source = archivePath;
  }

  if (input.thumbnail) {
    zip.file('thumbnail.png', input.thumbnail);
    preset.meta.thumbnail = 'thumbnail.png';
  }

  preset.meta.schemaVersion = SCHEMA_VERSION;
  preset.meta.updatedAt = Date.now();
  zip.file('frame.json', JSON.stringify(preset, null, 2));

  return zip.generateAsync({ type: 'blob' });
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
