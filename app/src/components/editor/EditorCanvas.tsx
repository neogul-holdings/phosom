// The canvas surface that hosts the document. Maps canvas-pixel coords to
// screen pixels via a uniform scale so operation transforms stay in
// canvas-space and round-trip to the preset JSON cleanly.

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';

import { EditableElement, EditableTransform } from './EditableElement';
import { OpRenderer } from './OpRenderer';
import { ResizeCorner, Corner } from './ResizeCorner';
import { RotationHandle } from './RotationHandle';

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

  // Measured absolute screen position of the canvas — fed to RotationHandle
  // so it can compute finger angle relative to the element center.
  const [canvasAbs, setCanvasAbs] = useState({ x: 0, y: 0 });
  const measure = useCallback(() => {
    viewRef.current?.measureInWindow((x, y) => setCanvasAbs({ x, y }));
  }, []);

  // Live rotation override. null = idle (use transform.rotation);
  // number = the exact rotation to render during an active handle drag.
  // The selected EditableElement reads the same value so it rotates in
  // sync. We only nil it AFTER React has rendered the new committed
  // rotation, which avoids a snap-back flicker on release.
  const handleLive = useSharedValue<number | null>(null);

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

  // Resolve the selected op's scaled transform for the handle position.
  let selectedTransform: EditableTransform | null = null;
  const selectedOp = ops.find((o) => o.id === selectedId);
  if (
    selectedOp &&
    (selectedOp.op === 'drawImage' || selectedOp.op === 'drawText' || selectedOp.op === 'takeCamera')
  ) {
    selectedTransform = {
      x: (selectedOp as any).x * scale,
      y: (selectedOp as any).y * scale,
      width: (selectedOp as any).width * scale,
      height: (selectedOp as any).height * scale,
      rotation: (selectedOp as any).rotation ?? 0,
    };
  }

  const commitRotation = (newRotation: number) => {
    if (!selectedOp || !selectedId) return;
    onChangeOp?.(selectedId, { rotation: newRotation } as Partial<Operation>);
    // NOTE: we don't null-out handleLive here — the useEffect below does
    // that once the new rotation prop has actually been rendered.
  };

  // Release the live override once the committed rotation matches what
  // the handle was showing, so the element and handle swap smoothly from
  // the live value back to the prop without a visible jump.
  const selectedRotation =
    selectedOp && (selectedOp.op === 'drawImage' || selectedOp.op === 'drawText' || selectedOp.op === 'takeCamera')
      ? (selectedOp as any).rotation ?? 0
      : null;
  useEffect(() => {
    handleLive.value = null;
  }, [selectedId, selectedRotation]);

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
      {ops.map((op) => {
        if (op.op === 'drawImage' || op.op === 'drawText' || op.op === 'takeCamera') {
          const t: EditableTransform = {
            x: (op as any).x * scale,
            y: (op as any).y * scale,
            width: (op as any).width * scale,
            height: (op as any).height * scale,
            rotation: (op as any).rotation ?? 0,
          };
          const isSelected = selectedId === op.id;
          return (
            <EditableElement
              key={op.id}
              transform={t}
              selected={isSelected}
              externalRotation={isSelected ? handleLive : undefined}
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

      {selectedTransform && (
        <>
          {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((c) => (
            <ResizeCorner
              key={c}
              transform={selectedTransform!}
              corner={c}
              onChange={(nt) =>
                onChangeOp?.(selectedId!, {
                  x: nt.x / scale,
                  y: nt.y / scale,
                  width: nt.width / scale,
                  height: nt.height / scale,
                  rotation: nt.rotation,
                } as Partial<Operation>)
              }
            />
          ))}
          <RotationHandle
            transform={selectedTransform}
            canvasAbs={canvasAbs}
            live={handleLive}
            onCommit={commitRotation}
          />
        </>
      )}
    </View>
  );
});
