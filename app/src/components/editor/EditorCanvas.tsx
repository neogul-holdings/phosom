// The canvas surface that hosts the document. Maps canvas-pixel coords to
// screen pixels via a uniform scale so operation transforms stay in
// canvas-space and round-trip to the preset JSON cleanly.

import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { EditableElement, EditableTransform } from './EditableElement';
import { localToCanvasPoint, pointInTransform, type Point } from './hitTest';
import { OpRenderer } from './OpRenderer';
import { ResizeCorner, Corner } from './ResizeCorner';
import { RotationHandle } from './RotationHandle';
import { SelectionPopover } from './SelectionPopover';

import { type ResolveCtx } from '@/lib/assetResolve';
import {
  CreateCanvasOp,
  Operation,
  Preset,
  getCanvas,
  getRenderOps,
  getTransform,
  isTransformable,
} from '@/lib/operations';

export type EditorCanvasHandle = {
  /** Capture the rendered canvas as PNG. Returns local file URI. */
  capture: (opts?: { format?: 'png' | 'jpg'; quality?: number }) => Promise<string>;
  /** Display pixels per canvas-native pixel. */
  getScale: () => number;
};

type Props = {
  preset: Preset;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChangeOp?: (id: string, patch: Partial<Operation>) => void;
  /**
   * Fired when a transform gesture (move/resize/rotate) activates on an
   * op. The editor opens a usePresetHistory session here so that every
   * in-flight onChangeOp call between start and end collapses into a
   * single undo entry.
   */
  onChangeOpStart?: (id: string) => void;
  /** Fired on gesture end / cancel / fail. Idempotent. */
  onChangeOpEnd?: () => void;
  /** Id of the drawText op currently being edited inline. */
  editingId?: string | null;
  /** Tap on an already-selected drawText op enters edit mode. */
  onEnterEdit?: (id: string) => void;
  /** Screen width/height budget for the canvas. */
  maxWidth: number;
  maxHeight: number;
  /** Optional per-slot captured image overrides (takeCamera ops). */
  capturedPhotos?: Record<string, string>;
  /** Drawing surface overlaid on the canvas at exact canvas dimensions. */
  drawingOverlay?: React.ReactNode;
  /** Selection popover handlers — rendered anchored to the selected op. */
  canCropSelected?: boolean;
  onReorderSelectedUp?: () => void;
  onReorderSelectedDown?: () => void;
  onCropSelected?: () => void;
  onDeleteSelected?: () => void;
  /** Asset source resolution context — passed to OpRenderer at render time. */
  resolveCtx?: ResolveCtx;
};

export const EditorCanvas = forwardRef<EditorCanvasHandle, Props>(function EditorCanvas(
  {
    preset,
    selectedId,
    onSelect,
    onChangeOp,
    onChangeOpStart,
    onChangeOpEnd,
    editingId,
    onEnterEdit,
    maxWidth,
    maxHeight,
    capturedPhotos,
    drawingOverlay,
    canCropSelected,
    onReorderSelectedUp,
    onReorderSelectedDown,
    onCropSelected,
    onDeleteSelected,
    resolveCtx,
  },
  ref,
) {
  const viewRef = useRef<View>(null);
  const canvas: CreateCanvasOp = getCanvas(preset);
  const ops = getRenderOps(preset);

  // Measured absolute screen position of the canvas — fed to RotationHandle
  // so it can compute finger angle relative to the element center.
  const [canvasAbs, setCanvasAbs] = useState({ x: 0, y: 0 });
  const measure = useCallback(() => {
    viewRef.current?.measureInWindow((x, y) => setCanvasAbs({ x, y }));
  }, []);

  // Fit canvas into available box while preserving aspect ratio.
  const ratio = canvas.width / canvas.height;
  const boxRatio = maxWidth / maxHeight;
  let w: number;
  let h: number;
  if (ratio > boxRatio) {
    w = maxWidth;
    h = maxWidth / ratio;
  } else {
    h = maxHeight;
    w = maxHeight * ratio;
  }
  const scale = w / canvas.width;

  // Convert an op's canvas-native transform to canvas-display pixels.
  const toDisplay = (op: Operation): EditableTransform => {
    const t = getTransform(op)!;
    return {
      x: t.x * scale,
      y: t.y * scale,
      width: t.width * scale,
      height: t.height * scale,
      rotation: t.rotation ?? 0,
    };
  };

  // Convert a canvas-display transform back to canvas-native coords for storage.
  const toCanvas = (t: EditableTransform): Partial<Operation> => ({
    x: t.x / scale,
    y: t.y / scale,
    width: t.width / scale,
    height: t.height / scale,
    rotation: t.rotation,
  } as Partial<Operation>);

  useImperativeHandle(ref, () => ({
    capture: async ({ format = 'png', quality = 1 } = {}) => {
      if (!viewRef.current) throw new Error('Canvas not ready');
      return await captureRef(viewRef.current, { format, quality });
    },
    getScale: () => scale,
  }));

  const selectedOp = ops.find((o) => o.id === selectedId);
  const selectedTransform =
    selectedOp && isTransformable(selectedOp) ? toDisplay(selectedOp) : null;

  // Option 2 — visual-only raise: the selected element paints last (on
  // top) so dragging it over neighbours doesn't tuck it underneath.
  // preset.operations order (and therefore the saved composite, which is
  // recomposed from ops, plus the thumbnail, captured after the selection
  // is cleared) is untouched. See S14P31F201-425.
  const renderOps = (() => {
    if (!selectedId) return ops;
    const idx = ops.findIndex((o) => o.id === selectedId);
    if (idx < 0) return ops;
    const reordered = [...ops];
    const [sel] = reordered.splice(idx, 1);
    reordered.push(sel);
    return reordered;
  })();

  // Option 1 — tap-cycle selection. A tap is delivered (by RN) to the
  // topmost element whose box covers it, but its box may sit over others.
  // Rebuild the full front-to-back stack under the tap point: select the
  // topmost on a fresh tap, and on a repeat tap step to the next element
  // beneath the current selection so covered stickers become reachable.
  const handleElementTap = (op: Operation, local: Point) => {
    const point = localToCanvasPoint(local, toDisplay(op));
    // Cycle over the stable preset z-order, NOT the Option-2 render order:
    // raising the selected element to the top would otherwise pin it at
    // index 0, so "the next one beneath" stays the same neighbour forever
    // and the bottommost of 3+ overlapping elements is never reachable.
    const stack = ops
      .filter(isTransformable)
      .filter((o) => pointInTransform(point, toDisplay(o)))
      .reverse(); // paint order → front-to-back
    if (stack.length === 0) {
      onSelect?.(op.id);
      return;
    }
    const selIdx = stack.findIndex((o) => o.id === selectedId);
    if (selIdx === -1) {
      onSelect?.(stack[0].id);
      return;
    }
    const current = stack[selIdx];
    // Re-tapping a selected text element re-opens inline editing rather
    // than cycling — preserves the prior tap-to-edit affordance.
    if (current.op === 'drawText') {
      if (editingId !== current.id) onEnterEdit?.(current.id);
      return;
    }
    const next = stack[(selIdx + 1) % stack.length];
    if (next.id === current.id) return;
    console.log(
      `[phosom:editor] tap-cycle stack=${stack.length} from=${current.id} -> ${next.id}`,
    );
    onSelect?.(next.id);
  };

  return (
    <View
      ref={viewRef}
      collapsable={false}
      onLayout={measure}
      style={{
        width: w,
        height: h,
        backgroundColor: canvas.background ?? '#fff',
      }}>
      {renderOps.map((op) => {
        if (!isTransformable(op)) return null;
        const t = toDisplay(op);
        const isSelected = selectedId === op.id;
        const isEditingThis = op.op === 'drawText' && editingId === op.id;
        return (
          <EditableElement
            key={op.id}
            transform={t}
            selected={isSelected}
            onSelect={(local) => handleElementTap(op, local)}
            onChange={(nt) => onChangeOp?.(op.id, toCanvas(nt))}
            onChangeStart={() => onChangeOpStart?.(op.id)}
            onChangeEnd={() => onChangeOpEnd?.()}>
            <OpRenderer
              op={op}
              capturedPhoto={op.op === 'takeCamera' ? capturedPhotos?.[op.id] : undefined}
              displayScale={scale}
              editing={
                isEditingThis
                  ? {
                      autoFocus: true,
                      onChangeText: (s) =>
                        onChangeOp?.(op.id, { text: s } as Partial<Operation>),
                      onMeasureHeight: (canvasHeight) => {
                        // Grow the box to fit the text. Skip sub-pixel
                        // noise so we don't churn the preset (and the edit
                        // session's undo entry) on every content callback.
                        const curr = getTransform(op)?.height ?? 0;
                        if (Math.abs(canvasHeight - curr) < 1) return;
                        console.log(
                          `[phosom:editor] text-grow ${op.id} h=${Math.round(canvasHeight)}`,
                        );
                        onChangeOp?.(op.id, { height: canvasHeight } as Partial<Operation>);
                      },
                    }
                  : undefined
              }
              resolveCtx={resolveCtx}
            />
          </EditableElement>
        );
      })}

      {drawingOverlay && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {drawingOverlay}
        </View>
      )}

      {selectedTransform && (
        <>
          {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((c) => (
            <ResizeCorner
              key={c}
              transform={selectedTransform}
              corner={c}
              onChange={(nt) => onChangeOp?.(selectedId!, toCanvas(nt))}
              onChangeStart={() => onChangeOpStart?.(selectedId!)}
              onChangeEnd={() => onChangeOpEnd?.()}
            />
          ))}
          <RotationHandle
            transform={selectedTransform}
            canvasAbs={canvasAbs}
            onChange={(newRotation) =>
              onChangeOp?.(selectedId!, { rotation: newRotation } as Partial<Operation>)
            }
            onChangeStart={() => onChangeOpStart?.(selectedId!)}
            onChangeEnd={() => onChangeOpEnd?.()}
          />
          <SelectionPopover
            x={selectedTransform.x}
            y={selectedTransform.y}
            width={selectedTransform.width}
            height={selectedTransform.height}
            canvasWidth={w}
            canvasHeight={h}
            canCrop={canCropSelected}
            onReorderUp={onReorderSelectedUp ?? (() => {})}
            onReorderDown={onReorderSelectedDown ?? (() => {})}
            onCrop={onCropSelected}
            onDelete={onDeleteSelected ?? (() => {})}
          />
        </>
      )}
    </View>
  );
});
