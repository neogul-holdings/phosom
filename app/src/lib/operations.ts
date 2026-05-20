// Operation schema for frame presets.
//
// A frame preset is an ordered list of operations. Each operation is a
// uniform object shape so new operations (filters, adjustments, effects)
// can be added without changing the engine contract.
//
// Ordering: list index = z-order (earlier = behind). The first operation
// must be `createCanvas`, which establishes the document dimensions.
//
// SOURCE INVARIANT: drawImage / takeCamera `source` is always an
// AssetSource ("assets/<filename>") in every place we hold a preset —
// memory, JSON, zip, DB. URI schemes are not allowed. Resolution to a
// renderable file URI happens at render time only via
// resolveAssetSource(); see lib/assetSource.ts and lib/assetResolve.ts.

import type { AssetSource } from './assetSource';

export type OperationId = string;

export type BaseOperation = {
  /** Discriminator for the operation. */
  op: 'createCanvas' | 'drawImage' | 'drawText' | 'takeCamera';
  /** Stable identifier for selection, updates, addressing. */
  id: OperationId;
  /** Toggle without deleting. */
  visible?: boolean;
  /** Locked layers cannot be selected in the editor. */
  locked?: boolean;
};

export type Transform = {
  /** Top-left in canvas coordinates (pixels). */
  x: number;
  y: number;
  /** Bounding-box size in canvas pixels. */
  width: number;
  height: number;
  /** Degrees, clockwise, around the bbox center. */
  rotation?: number;
};

export type CreateCanvasOp = BaseOperation & {
  op: 'createCanvas';
  /** Canvas size in logical pixels. */
  width: number;
  height: number;
  /** Background fill (css color). */
  background?: string;
};

export type DrawImageOp = BaseOperation & Transform & {
  op: 'drawImage';
  /** "assets/<filename>" — see SOURCE INVARIANT at the top of this file. */
  source: AssetSource;
  /** Used for stickers/backgrounds/drawings to tag categories. */
  kind?: 'image' | 'sticker' | 'drawing' | 'background';
  opacity?: number;
};

export type DrawTextOp = BaseOperation & Transform & {
  op: 'drawText';
  text: string;
  fontFamily?: string;
  fontSize: number;
  color: string;
  /** Outline color. `null`/undefined means no stroke. */
  strokeColor?: string | null;
  /** Outline thickness in px. Defaults to ~6% of fontSize when stroke is set. */
  strokeWidth?: number;
  align?: 'left' | 'center' | 'right';
  weight?: number | 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
  opacity?: number;
};

/**
 * Photo area. At capture time, the app shoots a photo into this slot.
 * The `slot` index orders multi-shot presets (0 first, 1 second, ...).
 * `source` is an optional fallback static image — when present it must
 * be an AssetSource. Captured photos taken during a camera session do
 * NOT live on op.source; they flow through composeFrame's `captured`
 * map at compose time and are discarded after.
 */
export type TakeCameraOp = BaseOperation & Transform & {
  op: 'takeCamera';
  slot: number;
  source?: AssetSource;
  facing?: 'front' | 'back';
};

export type Operation = CreateCanvasOp | DrawImageOp | DrawTextOp | TakeCameraOp;

export type PresetMeta = {
  /** Preset identifier (uuid-like). */
  id: string;
  /** User-facing name. */
  name: string;
  /** Free-text description. */
  description?: string;
  /** Creation timestamp (ms). */
  createdAt: number;
  /** Last modification timestamp (ms). */
  updatedAt: number;
  /** Tags for search. */
  tags?: string[];
  /** Layout kind — 'polaroid' | 'multi' | 'empty'. */
  type?: string;
  /** Layout variant identifier (e.g. 'mv', 'msq', 'ph'). */
  layout?: string;
  /** Author username or display name. */
  author?: string;
  /** Preset format version (semver). */
  schemaVersion: string;
  /** Thumbnail filename inside the archive. */
  thumbnail?: string;
};

export type Preset = {
  meta: PresetMeta;
  /** Ordered render list. operations[0] must be `createCanvas`. */
  operations: Operation[];
};

export const SCHEMA_VERSION = '1.0.0';

export function emptyPreset(
  name: string,
  width: number,
  height: number,
  background: string = '#ffffff',
): Preset {
  const now = Date.now();
  return {
    meta: {
      id: `preset-${now}`,
      name,
      createdAt: now,
      updatedAt: now,
      schemaVersion: SCHEMA_VERSION,
    },
    operations: [
      {
        op: 'createCanvas',
        id: 'canvas',
        width,
        height,
        background,
      },
    ],
  };
}

/** Does the first operation define the canvas? If not, prepend a default one. */
export function ensureCanvas(preset: Preset): Preset {
  if (preset.operations[0]?.op === 'createCanvas') return preset;
  return {
    ...preset,
    operations: [
      { op: 'createCanvas', id: 'canvas', width: 1080, height: 1920, background: '#ffffff' },
      ...preset.operations,
    ],
  };
}

export function getCanvas(preset: Preset): CreateCanvasOp {
  const first = preset.operations[0];
  if (first?.op === 'createCanvas') return first;
  return { op: 'createCanvas', id: 'canvas', width: 1080, height: 1920, background: '#ffffff' };
}

export function getRenderOps(preset: Preset): Exclude<Operation, CreateCanvasOp>[] {
  return preset.operations.filter((o) => o.op !== 'createCanvas') as Exclude<
    Operation,
    CreateCanvasOp
  >[];
}

/** First (and only) createCanvas op. Returns undefined for malformed presets. */
export function getCanvasOp(preset: Preset): CreateCanvasOp | undefined {
  return preset.operations.find((o) => o.op === 'createCanvas') as CreateCanvasOp | undefined;
}

/** All takeCamera slots in a preset, in operation order. */
export function getCameraSlots(preset: Preset): TakeCameraOp[] {
  return preset.operations.filter((o) => o.op === 'takeCamera') as TakeCameraOp[];
}

/**
 * Renumber takeCamera slot indices to a contiguous 0-based sequence in
 * operation order. The camera session keys its active slot from 0, so a
 * preset whose slots have a gap (e.g. [1, 2] after the first slot was
 * deleted in an older editor build) left the live preview and shutter
 * with no slot to match. This repairs presets persisted before the
 * editor-side renumber-on-delete fix landed — see S14P31F201-426.
 * Returns the same reference when nothing needs changing.
 */
export function normalizeCameraSlots(preset: Preset): Preset {
  let nextSlot = 0;
  let changed = false;
  const operations = preset.operations.map((op) => {
    if (op.op !== 'takeCamera') return op;
    const slot = nextSlot++;
    if ((op as TakeCameraOp).slot === slot) return op;
    changed = true;
    return { ...op, slot } as Operation;
  });
  if (!changed) return preset;
  console.log(`[phosom:slot] normalized non-contiguous camera slots → 0..${nextSlot - 1}`);
  return { ...preset, operations };
}

export function uid(prefix = 'op') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Fresh preset.meta.id for a new editor session. The combination of
 * timestamp and random suffix prevents two presets created in the
 * same millisecond (e.g. rapid taps on a starter template) from
 * colliding. Bundled starter templates ship with a hardcoded id in
 * their frame.json — every "new frame from this layout" call must
 * overwrite it with a fresh value or two saves collide on the same
 * archive path / preset_index row.
 */
export function freshPresetId(): string {
  return `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export type TransformableOp = DrawImageOp | DrawTextOp | TakeCameraOp;

export function isTransformable(op: Operation): op is TransformableOp {
  return op.op === 'drawImage' || op.op === 'drawText' || op.op === 'takeCamera';
}

export function getTransform(op: Operation): Transform | null {
  if (!isTransformable(op)) return null;
  return { x: op.x, y: op.y, width: op.width, height: op.height, rotation: op.rotation };
}
