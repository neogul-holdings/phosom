// Off-screen Skia compositor for camera-session save output.
//
// Renders the preset's operation list into a Surface sized to the canvas's
// native logical pixels (e.g. 1080x1440), so source camera photos are sampled
// directly from their full resolution into the final PNG. This replaces the
// previous react-native-view-shot capture, which was bound to display size.
//
// Layering follows operation order: createCanvas first (background fill),
// then drawImage / drawText / takeCamera in z-order. Transforms rotate
// around the bbox center; image fit honors the same 'cover' / 'fill' rules
// as on-screen rendering (background uses cover, everything else fills).

import { Directory, File, Paths } from 'expo-file-system';
import { ImageFormat, Skia } from '@shopify/react-native-skia';

import {
  type ResolveCtx,
  resolveAssetSource,
} from '@/lib/assetResolve';
import { asAssetSource, isAssetSource } from '@/lib/assetSource';
import {
  type DrawImageOp,
  type DrawTextOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
  getCanvas,
  getRenderOps,
} from '@/lib/operations';
import { ensureFontsByFamily } from '@/lib/fonts/fontLoader';

import { drawDrawImageOp, drawTakeCameraOp } from './drawImageOp';
import { drawDrawTextOp } from './drawTextOp';
import { loadSkiaImage } from './loadSkiaImage';

const COMPOSITES_DIR = Paths.cache.uri + 'composites/';

function ensureCompositesDir() {
  const dir = new Directory(COMPOSITES_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
}

/**
 * Local timestamp formatted for filenames: YYYY-MM-DD-HHmmss. Used as the
 * gallery-visible filename suffix so saved composites read cleanly when
 * sorted alphabetically.
 */
function formatTimestamp(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

/**
 * Render the preset to a JPEG at canvas-native resolution and write it to
 * cache. Returns the file:// URI of the written image.
 *
 * @param preset Resolved preset (drawImage sources should already be file://
 *               URIs after loadPreset()).
 * @param captured Map of takeCamera op id -> captured photo URI.
 * @param textOverrides Optional per-op text overrides applied at render
 *               time only — never written back to the preset. Lets the
 *               camera session swap a frame's text per-shoot (e.g. caption
 *               of the day) without mutating the source preset file.
 */
export async function composeFrame(
  preset: Preset,
  captured: Record<string, string>,
  textOverrides?: Record<string, string>,
  resolveCtx: ResolveCtx = {},
): Promise<string> {
  const canvasOp = getCanvas(preset);
  if (!canvasOp) throw new Error('composeFrame: preset has no createCanvas op');
  if (!canvasOp.width || !canvasOp.height) {
    throw new Error('composeFrame: invalid canvas dimensions');
  }

  const surface = Skia.Surface.MakeOffscreen(canvasOp.width, canvasOp.height);
  if (!surface) throw new Error('composeFrame: failed to allocate Skia surface');

  const skCanvas = surface.getCanvas();
  skCanvas.drawColor(Skia.Color(canvasOp.background ?? '#ffffff'));

  const ops = getRenderOps(preset);

  // Pre-load every catalog font referenced by drawText ops so the Skia
  // typeface provider has registered glyphs before the Paragraph builder
  // queries it. Falls back gracefully (system font) if a download fails;
  // the resolveFontFamilies helper appends a system fallback in that case.
  const families = new Set<string>();
  for (const op of ops) {
    if (op.op === 'drawText') {
      const fam = (op as DrawTextOp).fontFamily;
      if (fam) families.add(fam);
    }
  }
  if (families.size > 0) {
    await ensureFontsByFamily(families);
  }

  // Render ops sequentially. Image decode is async (file read + native
  // decode); doing it inline keeps z-order trivial and bounds peak memory
  // to one decoded image at a time per loop tick.
  for (const op of ops as Operation[]) {
    try {
      if (op.op === 'drawImage') {
        const draw = op as DrawImageOp;
        if (!draw.source || !isAssetSource(draw.source)) continue;
        const uri = resolveAssetSource(asAssetSource(draw.source), resolveCtx);
        const image = await loadSkiaImage(uri);
        drawDrawImageOp(skCanvas, draw, image);
      } else if (op.op === 'takeCamera') {
        const tk = op as TakeCameraOp;
        // Captured photos are runtime URIs (camera shutter output) and
        // bypass the AssetSource invariant. The fallback static image
        // (rare) must be a canonical AssetSource.
        let uri: string | null = null;
        if (captured[tk.id]) {
          uri = captured[tk.id];
        } else if (tk.source && isAssetSource(tk.source)) {
          uri = resolveAssetSource(asAssetSource(tk.source), resolveCtx);
        }
        if (!uri) continue;
        const image = await loadSkiaImage(uri);
        drawTakeCameraOp(skCanvas, tk, image);
      } else if (op.op === 'drawText') {
        const tx = op as DrawTextOp;
        const override = textOverrides?.[tx.id];
        const effective = override !== undefined ? { ...tx, text: override } : tx;
        drawDrawTextOp(skCanvas, effective);
      }
    } catch (e) {
      // Skip operations that fail to load rather than aborting the whole
      // composite — the user just shot photos and we don't want to discard
      // the session over a missing decoration asset.
      console.warn('composeFrame: skipping op due to error', op.op, op.id, e);
    }
  }

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  // JPEG (q=95) keeps file size in the 2-3MB range and lands the asset in
  // DCIM/ on Android's MediaStore (PNG would route to Pictures/). Source
  // camera photos are already JPEG so there is effectively no quality loss.
  const bytes = snapshot.encodeToBytes(ImageFormat.JPEG, 95);

  ensureCompositesDir();
  const outPath = `${COMPOSITES_DIR}Phosom-${formatTimestamp()}.jpg`;
  const outFile = new File(outPath);
  if (outFile.exists) outFile.delete();
  outFile.create();
  outFile.write(bytes);

  // Prune composites older than 7 days. Runs inline after every save
  // so the directory doesn't grow unbounded over many camera sessions.
  pruneOldComposites().catch((e) =>
    console.warn('composeFrame: pruneOldComposites failed', e),
  );

  return outPath;
}

const COMPOSITE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function pruneOldComposites(): Promise<void> {
  const dir = new Directory(COMPOSITES_DIR);
  if (!dir.exists) return;
  const entries = dir.list() as unknown as string[];
  if (!entries || entries.length === 0) return;
  const cutoff = Date.now() - COMPOSITE_MAX_AGE_MS;
  for (const entry of entries) {
    if (!entry.startsWith('Phosom-')) continue;
    const file = new File(dir, entry);
    if (file.exists && file.modificationTime) {
      const mtime = file.modificationTime * 1000;
      if (mtime < cutoff) {
        file.delete();
        console.log(`composeFrame: pruned old composite ${entry}`);
      }
    }
  }
}
