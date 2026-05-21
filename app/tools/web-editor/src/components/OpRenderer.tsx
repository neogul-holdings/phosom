import type { CSSProperties } from 'react';

import type {
  DrawImageOp,
  DrawTextOp,
  Operation,
  TakeCameraOp,
} from '../lib/operations';

type Props = { op: Operation };

export function OpRenderer({ op }: Props) {
  if (op.op === 'drawImage') return <DrawImage op={op} />;
  if (op.op === 'drawText') return <DrawText op={op} />;
  if (op.op === 'takeCamera') return <TakeCamera op={op} />;
  return null;
}

function DrawImage({ op }: { op: DrawImageOp }) {
  const style: CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: op.kind === 'background' ? 'cover' : 'fill',
    opacity: op.opacity ?? 1,
    pointerEvents: 'none',
    userSelect: 'none',
  };
  return <img src={op.source} style={style} draggable={false} alt="" />;
}

function DrawText({ op }: { op: DrawTextOp }) {
  const stroke = op.strokeColor;
  const strokeW = op.strokeWidth ?? Math.max(1, Math.round((op.fontSize ?? 24) * 0.06));
  const style: CSSProperties = {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent:
      op.align === 'right' ? 'flex-end' : op.align === 'left' ? 'flex-start' : 'center',
    color: op.color ?? '#2b2418',
    fontSize: op.fontSize ?? 24,
    fontWeight: (op.weight as number | string) ?? 500,
    // Quote the family so spaces and digits inside catalog names don't
    // confuse CSS, then chain a system fallback for the in-flight period
    // before the FontFace finishes loading.
    fontFamily: op.fontFamily
      ? `"${op.fontFamily}", -apple-system, BlinkMacSystemFont, sans-serif`
      : undefined,
    textAlign: op.align ?? 'center',
    opacity: op.opacity ?? 1,
    userSelect: 'none',
    pointerEvents: 'none',
    // Halo-style stroke approximation via text-shadow. Cheap and keeps text
    // selectable as wrapping text. For heavier strokes consider -webkit-text-stroke.
    textShadow: stroke
      ? `0 0 ${strokeW}px ${stroke}, 0 0 ${strokeW}px ${stroke}`
      : undefined,
    whiteSpace: 'pre-wrap',
    overflow: 'hidden',
    padding: 4,
  };
  return <div style={style}>{op.text}</div>;
}

function TakeCamera({ op }: { op: TakeCameraOp }) {
  if (op.source) {
    return (
      <img
        src={op.source}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
        draggable={false}
        alt=""
      />
    );
  }
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#f6f0e5',
        border: '2px dashed #d4c5a9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: 6,
        color: '#a79572',
        fontSize: 12,
        fontWeight: 600,
        pointerEvents: 'none',
        userSelect: 'none',
      }}>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          background: 'rgba(255,255,255,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        📷
      </div>
      사진 {op.slot + 1}
    </div>
  );
}
