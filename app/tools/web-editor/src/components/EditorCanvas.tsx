import {
  useCallback,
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
import { WebcamSlot, type WebcamSlotHandle } from './WebcamSlot';

const PAN_THRESHOLD = 4;
const ZOOM_FACTOR = 1.1;
const ZOOM_MIN = 0.05;
const ZOOM_MAX = 20;

type Props = {
  preset: Preset;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChangeOp: (id: string, patch: Partial<Operation>) => void;
  previewMode?: boolean;
  previewFills?: Map<string, string>;
  activeSlotId?: string | null;
  /** 슬롯 클릭 — 비활성 슬롯 클릭 시 활성화 요청 */
  onActivateSlot?: (slotId: string) => void;
  /** 활성 슬롯 클릭 시 비활성화 요청 */
  onCancelSlot?: () => void;
  /** 웹캠/파일 채우기 완료 */
  onFillSlot?: (slotId: string, blob: Blob) => void;
  /** 툴바 캡처 버튼에서 호출할 수 있도록 ref 전달 */
  webcamRef?: React.Ref<WebcamSlotHandle>;
};

type Viewport = { zoom: number; panX: number; panY: number };

type Drag =
  | { kind: 'move'; id: string; startX: number; startY: number; opX: number; opY: number }
  | { kind: 'resize'; id: string; corner: 'nw' | 'ne' | 'sw' | 'se'; startX: number; startY: number; opX: number; opY: number; opW: number; opH: number }
  | { kind: 'rotate'; id: string; centerX: number; centerY: number; startAngle: number; startRotation: number }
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
  onCancelSlot,
  onFillSlot,
  webcamRef,
}: Props) {
  const canvas: CreateCanvasOp = getCanvas(preset);
  const renderOps = getRenderOps(preset);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const [viewport, setViewport] = useState<Viewport>({ zoom: 1, panX: 0, panY: 0 });
  const [panning, setPanning] = useState(false);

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

  stateRef.current = { viewport, baseScale, canvasW: canvas.width, canvasH: canvas.height, containerW: containerSize.w, containerH: containerSize.h };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { viewport: vp, baseScale: bs, containerW, containerH } = stateRef.current;
      if (bs === 0) return;
      const factor = e.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
      const newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vp.zoom * factor));
      const oldTotal = bs * vp.zoom;
      const newTotal = bs * newZoom;
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      // transform-origin: 50% 50% → scale 중심이 컨테이너 중심이므로 ox 대신 containerW/2 사용
      const hw = containerW / 2;
      const hh = containerH / 2;
      setViewport({ zoom: newZoom, panX: mouseX - hw - (mouseX - hw - vp.panX) * newTotal / oldTotal, panY: mouseY - hh - (mouseY - hh - vp.panY) * newTotal / oldTotal });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const dragRef = useRef<Drag | null>(null);
  const pxToCanvas = (pxDelta: number) => (totalScale > 0 ? pxDelta / totalScale : 0);

  const onStageBackgroundPointerDown = (e: ReactPointerEvent) => {
    if (e.target !== e.currentTarget) return;
    stageRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, fromX: viewport.panX, fromY: viewport.panY, moved: false };
  };

  const onElementPointerDown = (e: ReactPointerEvent, op: Operation) => {
    if (previewMode) return;
    if (!isTransformable(op)) return;
    e.stopPropagation();
    onSelect(op.id);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { kind: 'move', id: op.id, startX: e.clientX, startY: e.clientY, opX: op.x, opY: op.y };
  };

  const onHandlePointerDown = (e: ReactPointerEvent, corner: 'nw' | 'ne' | 'sw' | 'se', op: Operation & Transform) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { kind: 'resize', id: op.id, corner, startX: e.clientX, startY: e.clientY, opX: op.x, opY: op.y, opW: op.width, opH: op.height };
  };

  const onRotateHandlePointerDown = (e: ReactPointerEvent, op: Operation & Transform) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const containerRect = containerRef.current!.getBoundingClientRect();
    // transform-origin: 50% 50% 기준 — 요소 중심의 화면 좌표
    const cx = containerRect.left + containerSize.w / 2 + viewport.panX + (op.x + op.width / 2 - canvas.width / 2) * totalScale;
    const cy = containerRect.top + containerSize.h / 2 + viewport.panY + (op.y + op.height / 2 - canvas.height / 2) * totalScale;
    dragRef.current = { kind: 'rotate', id: op.id, centerX: cx, centerY: cy, startAngle: Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI), startRotation: op.rotation ?? 0 };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'rotate') {
      let rotation = d.startRotation + (Math.atan2(e.clientY - d.centerY, e.clientX - d.centerX) * (180 / Math.PI) - d.startAngle);
      if (e.shiftKey) rotation = Math.round(rotation / 15) * 15;
      onChangeOp(d.id, { rotation } as Partial<Operation>);
      return;
    }
    if (d.kind === 'pan') {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) >= PAN_THRESHOLD) { d.moved = true; setPanning(true); }
      if (d.moved) setViewport((v) => ({ ...v, panX: d.fromX + dx, panY: d.fromY + dy }));
      return;
    }
    const dx = pxToCanvas(e.clientX - d.startX);
    const dy = pxToCanvas(e.clientY - d.startY);
    if (d.kind === 'move') {
      onChangeOp(d.id, { x: d.opX + dx, y: d.opY + dy } as Partial<Operation>);
    } else {
      let { opX, opY, opW, opH } = d;
      const min = 24;
      if (d.corner === 'se') { opW = Math.max(min, d.opW + dx); opH = Math.max(min, d.opH + dy); }
      else if (d.corner === 'sw') { const nw = Math.max(min, d.opW - dx); opX = d.opX + (d.opW - nw); opW = nw; opH = Math.max(min, d.opH + dy); }
      else if (d.corner === 'ne') { const nh = Math.max(min, d.opH - dy); opY = d.opY + (d.opH - nh); opH = nh; opW = Math.max(min, d.opW + dx); }
      else { const nw = Math.max(min, d.opW - dx); const nh = Math.max(min, d.opH - dy); opX = d.opX + (d.opW - nw); opY = d.opY + (d.opH - nh); opW = nw; opH = nh; }
      onChangeOp(d.id, { x: opX, y: opY, width: opW, height: opH } as Partial<Operation>);
    }
  };

  const onPointerUp = () => {
    const d = dragRef.current;
    if (d?.kind === 'pan') { setPanning(false); if (!d.moved) onSelect(null); }
    dragRef.current = null;
  };

  // 컨테이너의 패딩(회색 여백) 영역 클릭 시 선택 해제 — stage 핸들러로는
  // 캔버스 안쪽 빈 공간에서만 deselect 가 가능해 요소가 많은 프리셋에서
  // 프리셋 정보 패널로 돌아가기 어려운 문제 회피.
  const onContainerPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.target !== e.currentTarget) return;
      onSelect(null);
    },
    [onSelect],
  );

  // Esc 로 선택 해제 — 편집 모드일 때만, input/textarea 포커스 중에는 무시.
  useEffect(() => {
    if (previewMode) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      onSelect(null);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [previewMode, onSelect]);

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      onPointerDown={onContainerPointerDown}
    >
      {totalScale > 0 && (
        <div
          ref={stageRef}
          className="canvas-stage"
          onPointerDown={onStageBackgroundPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          style={{ width: canvas.width, height: canvas.height, background: canvas.background ?? '#ffffff', transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${totalScale})`, cursor: panning ? 'grabbing' : 'grab' }}>
          {renderOps.map((op) => {
            if (!isTransformable(op)) return null;
            const selected = !previewMode && op.id === selectedId;
            const isCamSlot = op.op === 'takeCamera';
            const isActive = previewMode && isCamSlot && op.id === activeSlotId;
            const fillUrl = isCamSlot ? previewFills?.get(op.id) : undefined;
            const renderOp = previewMode && isCamSlot && fillUrl ? ({ ...op, source: fillUrl } as TakeCameraOp) : op;

            return (
              <div
                key={op.id}
                className={[
                  'canvas-el',
                  selected ? 'selected' : '',
                  previewMode ? 'preview-el' : '',
                  isActive ? 'preview-slot-active' : '',
                  previewMode && isCamSlot && !isActive ? 'preview-slot-el' : '',
                ].filter(Boolean).join(' ')}
                onPointerDown={(e) => onElementPointerDown(e, op)}
                onClick={
                  previewMode && isCamSlot
                    ? (e) => {
                        e.stopPropagation();
                        if (isActive) onCancelSlot?.();
                        else onActivateSlot?.(op.id);
                      }
                    : undefined
                }
                style={{ left: op.x, top: op.y, width: op.width, height: op.height, transform: op.rotation ? `rotate(${op.rotation}deg)` : undefined }}>

                {isActive ? (
                  <WebcamSlot
                    ref={webcamRef}
                    totalScale={totalScale}
                    onFill={(blob) => onFillSlot?.(op.id, blob)}
                  />
                ) : (
                  <>
                    <OpRenderer op={renderOp} />
                    {selected && (
                      <>
                        <div className="handle handle-rotate" onPointerDown={(e) => onRotateHandlePointerDown(e, op)} />
                        {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
                          <div key={c} className={`handle handle-${c}`} onPointerDown={(e) => onHandlePointerDown(e, c, op)} />
                        ))}
                      </>
                    )}
                    {previewMode && isCamSlot && (
                      <div className="preview-slot-overlay">
                        {fillUrl
                          ? <div className="preview-slot-change">🔄 교체</div>
                          : <div className="preview-slot-hint"><span className="preview-slot-icon">📷</span><span>클릭해서 활성화</span></div>}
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
