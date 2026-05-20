// Geometry for tap-based selection on the editor canvas.
//
// Elements (stickers especially) render as rotated rectangles that often
// overlap. React Native's responder system only ever delivers a tap to
// the topmost view, so an element sitting underneath another can never be
// reached. These helpers let the canvas reconstruct the full stack of
// elements under a tap point and cycle selection downward on repeated
// taps — see S14P31F201-425.

import type { EditableTransform } from './EditableElement';

export type Point = { x: number; y: number };

/**
 * Map a point given in an element's local (pre-rotation) box space — e.g.
 * a Pressable's locationX/locationY, which range over [0,width]×[0,height]
 * — to canvas-display space, applying the element's rotation about its
 * center. For an unrotated element this is a plain translate by (x, y).
 */
export function localToCanvasPoint(local: Point, t: EditableTransform): Point {
  const cx = t.x + t.width / 2;
  const cy = t.y + t.height / 2;
  const relX = local.x - t.width / 2;
  const relY = local.y - t.height / 2;
  const rad = ((t.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: cx + relX * cos - relY * sin,
    y: cy + relX * sin + relY * cos,
  };
}

/**
 * Whether a canvas-display point falls inside an element's rotated
 * bounding box. The point is inverse-rotated into the element's local box
 * space and range-checked against [0,width]×[0,height].
 */
export function pointInTransform(p: Point, t: EditableTransform): boolean {
  const cx = t.x + t.width / 2;
  const cy = t.y + t.height / 2;
  const rad = (-(t.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const localX = dx * cos - dy * sin + t.width / 2;
  const localY = dx * sin + dy * cos + t.height / 2;
  return localX >= 0 && localX <= t.width && localY >= 0 && localY <= t.height;
}
