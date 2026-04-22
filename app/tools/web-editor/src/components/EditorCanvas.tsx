// Renders the preset onto a fixed-ratio canvas that scales to fit.
// Elements are positioned in canvas-native pixel coords; we wrap them in
// an inner Stage at intrinsic size and use CSS transform: scale() to
// paint them at display size. This keeps all math in canvas coords.

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

const PAN_THRESHOLD = 4;

import {
  getCanvas,
  getRenderOps,
  isTransformable,
  type CreateCanvasOp,
  type Operation,
  type Preset,
  type Transform,
} from '../lib/operations';
import { OpRenderer } from './OpRenderer';

type Props = {
  preset: Preset;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChangeOp: (id: string, patch: Partial<Operation>) => void;
};

type Drag =
  | { kind: 'move'; id: string; startX: number; startY: number; opX: number; opY: number }
  | {
      kind: 'resize';
      id: string;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      opX: number;
      opY: number;
      opW: number;
      opH: number;
    }
  | { kind: 'pan'; startX: number; startY: number; fromX: number; fromY: number; moved: boolean };

export function EditorCanvas({ preset, selectedId, onSelect, onChangeOp }: Props) {
  const canvas: CreateCanvasOp = getCanvas(preset);
  const renderOps = getRenderOps(preset);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setContainerSize({ w: rect.width, h: rect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = useMemo(() => {
    if (!containerSize.w || !containerSize.h) return 0;
    return Math.min(containerSize.w / canvas.width, containerSize.h / canvas.height);
  }, [canvas.width, canvas.height, containerSize]);

  const dragRef = useRef<Drag | null>(null);

  const pxToCanvas = (pxDelta: number) => (scale > 0 ? pxDelta / scale : 0);

  const onStageBackgroundPointerDown = (e: ReactPointerEvent) => {
    if (e.target !== e.currentTarget) return;
    stageRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      fromX: panOffset.x,
      fromY: panOffset.y,
      moved: false,
    };
  };

  const onElementPointerDown = (e: ReactPointerEvent, op: Operation) => {
    if (!isTransformable(op)) return;
    e.stopPropagation();
    onSelect(op.id);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      kind: 'move',
      id: op.id,
      startX: e.clientX,
      startY: e.clientY,
      opX: op.x,
      opY: op.y,
    };
  };

  const onHandlePointerDown = (
    e: ReactPointerEvent,
    corner: 'nw' | 'ne' | 'sw' | 'se',
    op: Operation & Transform,
  ) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      kind: 'resize',
      id: op.id,
      corner,
      startX: e.clientX,
      startY: e.clientY,
      opX: op.x,
      opY: op.y,
      opW: op.width,
      opH: op.height,
    };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'pan') {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) >= PAN_THRESHOLD) {
        d.moved = true;
        setPanning(true);
      }
      if (d.moved) setPanOffset({ x: d.fromX + dx, y: d.fromY + dy });
      return;
    }
    const dx = pxToCanvas(e.clientX - d.startX);
    const dy = pxToCanvas(e.clientY - d.startY);
    if (d.kind === 'move') {
      onChangeOp(d.id, { x: d.opX + dx, y: d.opY + dy } as Partial<Operation>);
    } else {
      let { opX, opY, opW, opH } = d;
      const minSize = 24;
      if (d.corner === 'se') {
        opW = Math.max(minSize, d.opW + dx);
        opH = Math.max(minSize, d.opH + dy);
      } else if (d.corner === 'sw') {
        const newW = Math.max(minSize, d.opW - dx);
        opX = d.opX + (d.opW - newW);
        opW = newW;
        opH = Math.max(minSize, d.opH + dy);
      } else if (d.corner === 'ne') {
        const newH = Math.max(minSize, d.opH - dy);
        opY = d.opY + (d.opH - newH);
        opH = newH;
        opW = Math.max(minSize, d.opW + dx);
      } else {
        const newW = Math.max(minSize, d.opW - dx);
        const newH = Math.max(minSize, d.opH - dy);
        opX = d.opX + (d.opW - newW);
        opY = d.opY + (d.opH - newH);
        opW = newW;
        opH = newH;
      }
      onChangeOp(d.id, { x: opX, y: opY, width: opW, height: opH } as Partial<Operation>);
    }
  };

  const onPointerUp = () => {
    const d = dragRef.current;
    if (d?.kind === 'pan') {
      setPanning(false);
      if (!d.moved) onSelect(null);
    }
    dragRef.current = null;
  };

  return (
    <div ref={containerRef} className="canvas-container">
      {scale > 0 && (
        <div
          ref={stageRef}
          className="canvas-stage"
          onPointerDown={onStageBackgroundPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{
            width: canvas.width,
            height: canvas.height,
            background: canvas.background ?? '#ffffff',
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${scale})`,
            cursor: panning ? 'grabbing' : 'grab',
          }}>
          {renderOps.map((op) => {
            if (!isTransformable(op)) return null;
            const selected = op.id === selectedId;
            return (
              <div
                key={op.id}
                className={`canvas-el${selected ? ' selected' : ''}`}
                onPointerDown={(e) => onElementPointerDown(e, op)}
                style={{
                  left: op.x,
                  top: op.y,
                  width: op.width,
                  height: op.height,
                  transform: op.rotation ? `rotate(${op.rotation}deg)` : undefined,
                }}>
                <OpRenderer op={op} />
                {selected && (
                  <>
                    {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                      <div
                        key={c}
                        className={`handle handle-${c}`}
                        onPointerDown={(e) => onHandlePointerDown(e, c, op)}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
