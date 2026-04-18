// The canvas surface that hosts the document. Maps canvas-pixel coords to
// screen pixels via a uniform scale so operation transforms stay in
// canvas-space and round-trip to the preset JSON cleanly.

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { EditableElement, EditableTransform } from './EditableElement';
import { OpRenderer } from './OpRenderer';

import {
  CreateCanvasOp,
  Operation,
  Preset,
  getCanvas,
  getRenderOps,
} from '@/lib/operations';

export type EditorCanvasHandle = {
  /** Capture the rendered canvas as PNG. Returns local file URI. */
  capture: (opts?: { format?: 'png' | 'jpg'; quality?: number }) => Promise<string>;
};

type Props = {
  preset: Preset;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChangeOp?: (id: string, patch: Partial<Operation>) => void;
  /** Screen width/height budget for the canvas. */
  maxWidth: number;
  maxHeight: number;
  /** Optional per-slot captured image overrides (takeCamera ops). */
  capturedPhotos?: Record<string, string>;
};

export const EditorCanvas = forwardRef<EditorCanvasHandle, Props>(function EditorCanvas(
  { preset, selectedId, onSelect, onChangeOp, maxWidth, maxHeight, capturedPhotos },
  ref,
) {
  const viewRef = useRef<View>(null);
  const canvas: CreateCanvasOp = getCanvas(preset);
  const ops = getRenderOps(preset);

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

  useImperativeHandle(ref, () => ({
    capture: async ({ format = 'png', quality = 1 } = {}) => {
      if (!viewRef.current) throw new Error('Canvas not ready');
      return await captureRef(viewRef.current, { format, quality });
    },
  }));

  return (
    <View
      ref={viewRef}
      collapsable={false}
      style={{
        width: w,
        height: h,
        backgroundColor: canvas.background ?? '#fff',
        overflow: 'hidden',
      }}
      onStartShouldSetResponder={() => true}
      onResponderRelease={() => onSelect?.(null)}>
      {ops.map((op) => {
        if (op.op === 'drawImage' || op.op === 'drawText' || op.op === 'takeCamera') {
          const t: EditableTransform = {
            x: (op as any).x * scale,
            y: (op as any).y * scale,
            width: (op as any).width * scale,
            height: (op as any).height * scale,
            rotation: (op as any).rotation ?? 0,
          };
          return (
            <EditableElement
              key={op.id}
              transform={t}
              selected={selectedId === op.id}
              onSelect={() => onSelect?.(op.id)}
              onChange={(nt) =>
                onChangeOp?.(op.id, {
                  x: nt.x / scale,
                  y: nt.y / scale,
                  width: nt.width / scale,
                  height: nt.height / scale,
                  rotation: nt.rotation,
                } as Partial<Operation>)
              }>
              <OpRenderer
                op={op}
                capturedPhoto={
                  op.op === 'takeCamera' ? capturedPhotos?.[op.id] : undefined
                }
              />
            </EditableElement>
          );
        }
        return null;
      })}
    </View>
  );
});
