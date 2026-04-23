// Renders the preset onto a fixed-ratio canvas that scales to fit.
// Elements are positioned in canvas-native pixel coords; we wrap them in
// an inner Stage at intrinsic size and use CSS transform: scale() to
// paint them at display size. This keeps all math in canvas coords.

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import {
  getCanvas,
  getRenderOps,
  isTransformable,
  type CreateCanvasOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
  type Transform,
} from '../lib/operations';
import { OpRenderer } from './OpRenderer';
import { WebcamSlot } from './WebcamSlot';

const PAN_THRESHOLD = 4;
const ZOOM_FACTOR = 1.1;
const ZOOM_MIN = 0.05;
const ZOOM_MAX = 20;

type Props = {
  preset: Preset;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChangeOp: (id: string, patch: Partial<Operation>) => void;
  /** 미리보기 모드: 요소 편집 비활성화, 카메라 슬롯 클릭으로 웹캠 활성화 */
  previewMode?: boolean;
  /** 미리보기에서 채운 사진 (slotId → blob URL) */
  previewFills?: Map<string, string>;
  /** 현재 웹캠이 활성화된 슬롯 ID */
  activeSlotId?: string | null;
  /** 슬롯 클릭 시 웹캠 활성화 요청 */
  onActivateSlot?: (slotId: string) => void;
  /** 웹캠 촬영/파일 선택 완료 */
  onFillSlot?: (slotId: string, blob: Blob) => void;
  /** 웹캠 취소 */
  onCancelSlot?: () => void;
};

type Viewport = { zoom: number; panX: number; panY: number };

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
  | {
      kind: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      startRotation: number;
    }
  | { kind: 'pan'; startX: number; startY: number; fromX: number; fromY: number; moved: boolean };

export function EditorCanvas({
  preset,
  selectedId,
  onSelect,
  onChangeOp,
  previewMode = false,
  previewFills,
  activeSlotId,
  onActivateSlot,
  onFillSlot,
  onCancelSlot,
}: Props) {
  const canvas: CreateCanvasOp = getCanvas(preset);
  const renderOps = getRenderOps(preset);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [viewport, setViewport] = useState<Viewport>({ zoom: 1, panX: 0, panY: 0 });
  const [panning, setPanning] = useState(false);

  // Always-current ref for use inside non-React event listeners.
  const stateRef = useRef({ viewport, baseScale: 0, canvasW: canvas.width, canvasH: canvas.height, containerW: containerSize.w, containerH: containerSize.h });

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

  const baseScale = useMemo(() => {
    if (!containerSize.w || !containerSize.h) return 0;
    return Math.min(containerSize.w / canvas.width, containerSize.h / canvas.height);
  }, [canvas.width, canvas.height, containerSize]);

  const totalScale = baseScale * viewport.zoom;

  // Keep stateRef in sync on every render.
  stateRef.current = {
    viewport,
    baseScale,
    canvasW: canvas.width,
    canvasH: canvas.height,
    containerW: containerSize.w,
    containerH: containerSize.h,
  };

  // Wheel zoom — must be non-passive to prevent page scroll.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { viewport: vp, baseScale: bs, canvasW, canvasH, containerW, containerH } = stateRef.current;
      if (bs === 0) return;

      const factor = e.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
      const newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vp.zoom * factor));
      const oldTotal = bs * vp.zoom;
      const newTotal = bs * newZoom;

      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const ox = (containerW - canvasW) / 2;
      const oy = (containerH - canvasH) / 2;
      const newPanX = mouseX - ox - (mouseX - ox - vp.panX) * newTotal / oldTotal;
      const newPanY = mouseY - oy - (mouseY - oy - vp.panY) * newTotal / oldTotal;

      setViewport({ zoom: newZoom, panX: newPanX, panY: newPanY });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const dragRef = useRef<Drag | null>(null);

  const pxToCanvas = (pxDelta: number) => (totalScale > 0 ? pxDelta / totalScale : 0);

  const onStageBackgroundPointerDown = (e: ReactPointerEvent) => {
    if (e.target !== e.currentTarget) return;
    stageRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      fromX: viewport.panX,
      fromY: viewport.panY,
      moved: false,
    };
  };

  const onElementPointerDown = (e: ReactPointerEvent, op: Operation) => {
    if (previewMode) return;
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

  const onRotateHandlePointerDown = (e: ReactPointerEvent, op: Operation & Transform) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const containerRect = containerRef.current!.getBoundingClientRect();
    const ox = (containerSize.w - canvas.width) / 2;
    const oy = (containerSize.h - canvas.height) / 2;
    const cx = containerRect.left + ox + viewport.panX + (op.x + op.width / 2) * totalScale;
    const cy = containerRect.top + oy + viewport.panY + (op.y + op.height / 2) * totalScale;
    dragRef.current = {
      kind: 'rotate',
      id: op.id,
      centerX: cx,
      centerY: cy,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI),
      startRotation: op.rotation ?? 0,
    };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'rotate') {
      const angle = Math.atan2(e.clientY - d.centerY, e.clientX - d.centerX) * (180 / Math.PI);
      let rotation = d.startRotation + (angle - d.startAngle);
      if (e.shiftKey) rotation = Math.round(rotation / 15) * 15;
      onChangeOp(d.id, { rotation } as Partial<Operation>);
      return;
    }
    if (d.kind === 'pan') {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) >= PAN_THRESHOLD) {
        d.moved = true;
        setPanning(true);
      }
      if (d.moved) setViewport((v) => ({ ...v, panX: d.fromX + dx, panY: d.fromY + dy }));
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
      {totalScale > 0 && (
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
            transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${totalScale})`,
            cursor: panning ? 'grabbing' : 'grab',
          }}>
          {renderOps.map((op) => {
            if (!isTransformable(op)) return null;
            const selected = !previewMode && op.id === selectedId;
            const isCamSlot = op.op === 'takeCamera';
            const isActive = previewMode && isCamSlot && op.id === activeSlotId;
            const fillUrl = isCamSlot ? previewFills?.get(op.id) : undefined;

            // 미리보기 모드에서 채운 사진으로 대체 렌더링
            const renderOp =
              previewMode && isCamSlot && fillUrl
                ? ({ ...op, source: fillUrl } as TakeCameraOp)
                : op;

            return (
              <div
                key={op.id}
                className={[
                  'canvas-el',
                  selected ? 'selected' : '',
                  previewMode ? 'preview-el' : '',
                  previewMode && isCamSlot && !isActive ? 'preview-slot-el' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onPointerDown={(e) => onElementPointerDown(e, op)}
                onClick={
                  previewMode && isCamSlot && !isActive
                    ? (e) => {
                        e.stopPropagation();
                        onActivateSlot?.(op.id);
                      }
                    : undefined
                }
                style={{
                  left: op.x,
                  top: op.y,
                  width: op.width,
                  height: op.height,
                  transform: op.rotation ? `rotate(${op.rotation}deg)` : undefined,
                }}>

                {isActive ? (
                  // 활성 슬롯: 슬롯 내부에 웹캠 직접 표시
                  <WebcamSlot
                    totalScale={totalScale}
                    onFill={(blob) => onFillSlot?.(op.id, blob)}
                    onCancel={() => onCancelSlot?.()}
                  />
                ) : (
                  <>
                    <OpRenderer op={renderOp} />

                    {/* 편집 모드: 선택 핸들 */}
                    {selected && (
                      <>
                        <div
                          className="handle handle-rotate"
                          onPointerDown={(e) => onRotateHandlePointerDown(e, op)}
                        />
                        {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                          <div
                            key={c}
                            className={`handle handle-${c}`}
                            onPointerDown={(e) => onHandlePointerDown(e, c, op)}
                          />
                        ))}
                      </>
                    )}

                    {/* 미리보기 모드: 호버 오버레이 */}
                    {previewMode && isCamSlot && (
                      <div className="preview-slot-overlay">
                        {fillUrl ? (
                          <div className="preview-slot-change">🔄 교체</div>
                        ) : (
                          <div className="preview-slot-hint">
                            <span className="preview-slot-icon">📷</span>
                            <span>클릭해서 사진 채우기</span>
                          </div>
                        )}
                      </div>
                    )}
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
