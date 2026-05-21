import { FONT_CATALOG, getFontEntry } from '../lib/fonts/catalog';
import { ensureFont, useFontStates } from '../lib/fonts/fontLoader';
import type { DrawTextOp, Operation, PresetMeta } from '../lib/operations';

type Props = {
  op: Operation | null;
  onChange: (id: string, patch: Partial<Operation>) => void;
  meta: PresetMeta;
  onChangeMeta: (patch: Partial<PresetMeta>) => void;
};

export function Inspector({ op, onChange, meta, onChangeMeta }: Props) {
  if (!op) {
    return (
      <div className="inspector">
        <h3>프리셋 정보</h3>
        <PresetMetaFields meta={meta} onChangeMeta={onChangeMeta} />
        <p className="inspector-hint">요소를 선택하면 속성이 여기에 표시됩니다.</p>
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

function PresetMetaFields({
  meta,
  onChangeMeta,
}: {
  meta: PresetMeta;
  onChangeMeta: (patch: Partial<PresetMeta>) => void;
}) {
  return (
    <>
      <label className="field field-wide">
        <span>이름</span>
        <input
          type="text"
          value={meta.name}
          onChange={(e) => onChangeMeta({ name: e.target.value })}
        />
      </label>
      <label className="field field-wide">
        <span>제작자</span>
        <input
          type="text"
          value={meta.author ?? ''}
          placeholder="이름 또는 스튜디오명"
          onChange={(e) => onChangeMeta({ author: e.target.value || undefined })}
        />
      </label>
      <label className="field field-wide">
        <span>설명</span>
        <textarea
          rows={3}
          value={meta.description ?? ''}
          placeholder="이 프레임에 대한 짧은 설명"
          onChange={(e) => onChangeMeta({ description: e.target.value || undefined })}
        />
      </label>
    </>
  );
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
  const fontStates = useFontStates();
  const currentEntry = FONT_CATALOG.find((f) => f.family === op.fontFamily);
  const currentId = currentEntry?.id ?? '';
  const currentState = currentId ? (fontStates[currentId] ?? 'idle') : 'idle';
  const handleFontChange = (id: string) => {
    if (!id) {
      onChange(op.id, { fontFamily: undefined });
      return;
    }
    const entry = getFontEntry(id);
    if (!entry) return;
    onChange(op.id, { fontFamily: entry.family, weight: entry.weight });
    // Kick off the lazy download; preview falls back to system fonts
    // until document.fonts has the new family registered.
    ensureFont(id).catch(() => {});
  };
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
      <label className="field field-wide">
        <span>
          폰트
          {currentState === 'loading' && (
            <span style={{ marginLeft: 6, fontSize: 11, color: '#888' }}>다운로드 중…</span>
          )}
          {currentState === 'error' && (
            <span style={{ marginLeft: 6, fontSize: 11, color: '#c0392b' }}>실패 — 다시 선택</span>
          )}
        </span>
        <select value={currentId} onChange={(e) => handleFontChange(e.target.value)}>
          <option value="">시스템 기본</option>
          {FONT_CATALOG.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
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
