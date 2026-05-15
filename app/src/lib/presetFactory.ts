// Build a starter Preset for a (type, layout) combo from the create flow.
// Returns a preset with a createCanvas op + slot(s) as takeCamera ops.

import { Operation, Preset, SCHEMA_VERSION, freshPresetId, uid } from './operations';

/** Canonical preset family. Routes pass it as a raw string via expo-router
 *  params; the editor / camera-session chains narrow at the boundary
 *  through `coercePresetType` so downstream code stays typed. */
export type PresetType = 'empty' | 'polaroid' | 'multi';

const PRESET_TYPES: readonly PresetType[] = ['empty', 'polaroid', 'multi'];

/** Narrow an untrusted router param to a PresetType. Falls back to
 *  `fallback` (default `'empty'`) for missing / unknown values so a
 *  malformed deep link never propagates `as any` downstream. */
export function coercePresetType(v: string | undefined, fallback: PresetType = 'empty'): PresetType {
  return PRESET_TYPES.includes(v as PresetType) ? (v as PresetType) : fallback;
}

export type CreateParams = {
  type: PresetType;
  layout: string;
  width?: number;
  height?: number;
};

// Bounds for user-entered canvas resolution. Matches the input clamp in
// create-layout so a hand-typed value can never blow up rendering memory
// or shrink to something the editor can't meaningfully draw on.
export const MIN_CANVAS_DIM = 240;
export const MAX_CANVAS_DIM = 4096;

export function buildStarterPreset(params: CreateParams, name = '새 프레임'): Preset {
  const { type, layout } = params;

  // Canvas reference size.
  let cw = 1080;
  let ch = 1920;

  const ops: Operation[] = [];
  const now = Date.now();

  if (type === 'empty') {
    if (layout === 'h') {
      cw = 1920;
      ch = 1080;
    } else if (layout === 'custom') {
      const w = Math.round(params.width ?? 1080);
      const h = Math.round(params.height ?? 1920);
      cw = Math.max(MIN_CANVAS_DIM, Math.min(MAX_CANVAS_DIM, w));
      ch = Math.max(MIN_CANVAS_DIM, Math.min(MAX_CANVAS_DIM, h));
    }
    ops.push({
      op: 'createCanvas',
      id: 'canvas',
      width: cw,
      height: ch,
      background: '#ffffff',
    });
    ops.push({
      op: 'takeCamera',
      id: uid('slot'),
      slot: 0,
      x: cw * 0.08,
      y: ch * 0.08,
      width: cw * 0.84,
      height: ch * 0.72,
      rotation: 0,
    });
  } else if (type === 'polaroid') {
    const horizontal = layout === 'ph';
    if (horizontal) {
      cw = 1600;
      ch = 1200;
    } else {
      cw = 1200;
      ch = 1500;
    }
    ops.push({
      op: 'createCanvas',
      id: 'canvas',
      width: cw,
      height: ch,
      background: '#ffffff',
    });
    ops.push({
      op: 'takeCamera',
      id: uid('slot'),
      slot: 0,
      x: cw * 0.07,
      y: ch * 0.07,
      width: cw * 0.86,
      height: ch * 0.72,
      rotation: 0,
    });
    ops.push({
      op: 'drawText',
      id: uid('text'),
      text: 'Phosom',
      fontSize: 72,
      color: '#6b5f4c',
      align: 'center',
      weight: '500',
      x: cw * 0.1,
      y: ch * 0.84,
      width: cw * 0.8,
      height: ch * 0.1,
      rotation: 0,
    });
  } else {
    // multi
    if (layout === 'mv') {
      cw = 600;
      ch = 1800;
      ops.push({
        op: 'createCanvas',
        id: 'canvas',
        width: cw,
        height: ch,
        background: '#ffffff',
      });
      const padding = 40;
      const slotW = cw - padding * 2;
      const totalH = ch - padding * 2 - 80; // leave space for caption
      const slotH = (totalH - 3 * 20) / 4;
      for (let i = 0; i < 4; i++) {
        ops.push({
          op: 'takeCamera',
          id: uid('slot'),
          slot: i,
          x: padding,
          y: padding + i * (slotH + 20),
          width: slotW,
          height: slotH,
          rotation: 0,
        });
      }
      ops.push({
        op: 'drawText',
        id: uid('text'),
        text: 'Phosom · 2026.04',
        fontSize: 40,
        color: '#6b5f4c',
        align: 'center',
        x: padding,
        y: ch - padding - 60,
        width: slotW,
        height: 60,
        rotation: 0,
      });
    } else if (layout === 'msq') {
      cw = 1200;
      ch = 1200;
      ops.push({
        op: 'createCanvas',
        id: 'canvas',
        width: cw,
        height: ch,
        background: '#ffffff',
      });
      const padding = 40;
      const slotSize = (cw - padding * 2 - 20) / 2;
      const positions = [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ];
      positions.forEach(([gx, gy], i) => {
        ops.push({
          op: 'takeCamera',
          id: uid('slot'),
          slot: i,
          x: padding + gx * (slotSize + 20),
          y: padding + gy * (slotSize + 20),
          width: slotSize,
          height: slotSize,
          rotation: 0,
        });
      });
    } else if (layout === 'mh') {
      cw = 2400;
      ch = 720;
      ops.push({
        op: 'createCanvas',
        id: 'canvas',
        width: cw,
        height: ch,
        background: '#ffffff',
      });
      const padding = 30;
      const slotW = (cw - padding * 2 - 3 * 20) / 4;
      const slotH = ch - padding * 2;
      for (let i = 0; i < 4; i++) {
        ops.push({
          op: 'takeCamera',
          id: uid('slot'),
          slot: i,
          x: padding + i * (slotW + 20),
          y: padding,
          width: slotW,
          height: slotH,
          rotation: 0,
        });
      }
    }
  }

  return {
    meta: {
      id: freshPresetId(),
      name,
      createdAt: now,
      updatedAt: now,
      schemaVersion: SCHEMA_VERSION,
      type,
      layout,
    },
    operations: ops,
  };
}
