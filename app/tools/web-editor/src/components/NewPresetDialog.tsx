import { useState } from 'react';

type Props = {
  onConfirm: (width: number, height: number) => void;
  onCancel: () => void;
};

const PRESETS = [
  { label: '세로 4:5 (1080×1350)', w: 1080, h: 1350 },
  { label: '세로 9:16 (1080×1920)', w: 1080, h: 1920 },
  { label: '정사각형 (1080×1080)', w: 1080, h: 1080 },
  { label: '가로 16:9 (1920×1080)', w: 1920, h: 1080 },
  { label: '직접 입력', w: 0, h: 0 },
];

export function NewPresetDialog({ onConfirm, onCancel }: Props) {
  const [selected, setSelected] = useState(1);
  const [w, setW] = useState(1080);
  const [h, setH] = useState(1920);

  const isCustom = selected === PRESETS.length - 1;

  const handleSelect = (i: number) => {
    setSelected(i);
    if (PRESETS[i].w) {
      setW(PRESETS[i].w);
      setH(PRESETS[i].h);
    }
  };

  const handleConfirm = () => {
    const fw = Math.max(1, Math.round(w));
    const fh = Math.max(1, Math.round(h));
    onConfirm(fw, fh);
  };

  return (
    <div className="dialog-overlay" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog">
        <h3>새 프레임 만들기</h3>
        <div className="dialog-presets">
          {PRESETS.map((p, i) => (
            <button
              key={i}
              className={`dialog-preset-btn${selected === i ? ' active' : ''}`}
              onClick={() => handleSelect(i)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="dialog-size">
          <label className="field">
            <span>너비 (px)</span>
            <input
              type="number"
              value={w}
              min={1}
              disabled={!isCustom}
              onChange={(e) => setW(Number(e.target.value) || 1)}
            />
          </label>
          <label className="field">
            <span>높이 (px)</span>
            <input
              type="number"
              value={h}
              min={1}
              disabled={!isCustom}
              onChange={(e) => setH(Number(e.target.value) || 1)}
            />
          </label>
        </div>
        <div className="dialog-actions">
          <button onClick={onCancel}>취소</button>
          <button className="primary" onClick={handleConfirm}>만들기</button>
        </div>
      </div>
    </div>
  );
}
