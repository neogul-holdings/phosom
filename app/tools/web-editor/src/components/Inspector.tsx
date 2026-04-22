import type { DrawTextOp, Operation } from '../lib/operations';

type Props = {
  op: Operation | null;
  onChange: (id: string, patch: Partial<Operation>) => void;
};

export function Inspector({ op, onChange }: Props) {
  if (!op) {
    return (
      <div className="inspector empty">
        <p>요소를 선택하면 속성이 여기에 표시됩니다.</p>
      </div>
    );
  }

  if (op.op === 'createCanvas') return null;

  return (
    <div className="inspector">
      <h3>{labelFor(op.op)}</h3>
      <div className="inspector-grid">
        <NumberField label="x" value={op.x} onChange={(v) => onChange(op.id, { x: v })} />
        <NumberField label="y" value={op.y} onChange={(v) => onChange(op.id, { y: v })} />
        <NumberField
          label="w"
          value={op.width}
          onChange={(v) => onChange(op.id, { width: Math.max(1, v) })}
        />
        <NumberField
          label="h"
          value={op.height}
          onChange={(v) => onChange(op.id, { height: Math.max(1, v) })}
        />
        <NumberField
          label="회전°"
          value={op.rotation ?? 0}
          onChange={(v) => onChange(op.id, { rotation: v })}
        />
      </div>

      {op.op === 'drawText' && <TextFields op={op} onChange={onChange} />}
    </div>
  );
}

function labelFor(op: Operation['op']) {
  switch (op) {
    case 'drawImage':
      return '이미지';
    case 'drawText':
      return '텍스트';
    case 'takeCamera':
      return '카메라 슬롯';
    default:
      return op;
  }
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        value={Math.round(value)}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
    </label>
  );
}

function TextFields({
  op,
  onChange,
}: {
  op: DrawTextOp;
  onChange: (id: string, patch: Partial<Operation>) => void;
}) {
  return (
    <>
      <label className="field field-wide">
        <span>내용</span>
        <textarea
          rows={2}
          value={op.text}
          onChange={(e) => onChange(op.id, { text: e.target.value })}
        />
      </label>
      <div className="inspector-grid">
        <NumberField
          label="크기"
          value={op.fontSize}
          onChange={(v) => onChange(op.id, { fontSize: Math.max(6, v) })}
        />
        <label className="field">
          <span>색</span>
          <input
            type="color"
            value={op.color}
            onChange={(e) => onChange(op.id, { color: e.target.value })}
          />
        </label>
        <label className="field">
          <span>테두리</span>
          <input
            type="color"
            value={op.strokeColor ?? '#ffffff'}
            onChange={(e) => onChange(op.id, { strokeColor: e.target.value })}
          />
        </label>
        <label className="field">
          <span>테두리 off</span>
          <input
            type="checkbox"
            checked={op.strokeColor == null}
            onChange={(e) =>
              onChange(op.id, { strokeColor: e.target.checked ? null : '#ffffff' })
            }
          />
        </label>
        <label className="field">
          <span>정렬</span>
          <select
            value={op.align ?? 'center'}
            onChange={(e) =>
              onChange(op.id, { align: e.target.value as DrawTextOp['align'] })
            }>
            <option value="left">왼쪽</option>
            <option value="center">가운데</option>
            <option value="right">오른쪽</option>
          </select>
        </label>
      </div>
    </>
  );
}
