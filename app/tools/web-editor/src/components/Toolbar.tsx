import { useRef, type ChangeEvent } from 'react';

type Props = {
  onOpenFile: (file: File) => void;
  onSave: () => void;
  onNew: () => void;
  onAddText: () => void;
  onAddImage: (file: File) => void;
  onAddCameraSlot: () => void;
  onReorder: (dir: 'up' | 'down') => void;
  onDuplicate: () => void;
  onDelete: () => void;
  canAct: boolean;
  bg: string;
  onChangeBg: (bg: string) => void;
  canvasName: string;
  onRename: (name: string) => void;
  /** 미리보기 모드 여부 */
  previewMode: boolean;
  /** 미리보기 모드 토글 */
  onTogglePreview: () => void;
  /** 미리보기 이미지 내보내기 */
  onExport: () => void;
  /** 내보내기 진행 중 */
  exporting: boolean;
};

export function Toolbar({
  onOpenFile,
  onSave,
  onNew,
  onAddText,
  onAddImage,
  onAddCameraSlot,
  onReorder,
  onDuplicate,
  onDelete,
  canAct,
  bg,
  onChangeBg,
  canvasName,
  onRename,
  previewMode,
  onTogglePreview,
  onExport,
  exporting,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const pickPreset = () => fileRef.current?.click();
  const pickImage = () => imgRef.current?.click();

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onOpenFile(f);
    e.target.value = '';
  };
  const onImgChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onAddImage(f);
    e.target.value = '';
  };

  return (
    <div className={`toolbar${previewMode ? ' toolbar-preview-mode' : ''}`}>
      {/* 파일 작업 — 항상 표시 */}
      <div className="toolbar-group">
        <button onClick={onNew} disabled={previewMode}>새로 만들기</button>
        <button onClick={pickPreset} disabled={previewMode}>열기</button>
        <button onClick={onSave} className="primary" disabled={previewMode}>
          저장 (.frame.preset)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".frame.preset,.zip,application/zip"
          style={{ display: 'none' }}
          onChange={onFileChange}
        />
      </div>

      <div className="toolbar-divider" />

      {/* 캔버스 정보 — 편집 모드에서만 */}
      {!previewMode && (
        <>
          <div className="toolbar-group">
            <label className="toolbar-field">
              이름
              <input
                type="text"
                value={canvasName}
                onChange={(e) => onRename(e.target.value)}
              />
            </label>
            <label className="toolbar-field">
              배경
              <input
                type="color"
                value={bg}
                onChange={(e) => onChangeBg(e.target.value)}
              />
            </label>
          </div>

          <div className="toolbar-divider" />

          <div className="toolbar-group">
            <button onClick={onAddText}>+ 텍스트</button>
            <button onClick={pickImage}>+ 이미지</button>
            <button onClick={onAddCameraSlot}>+ 카메라 슬롯</button>
            <input
              ref={imgRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={onImgChange}
            />
          </div>

          <div className="toolbar-divider" />

          <div className="toolbar-group">
            <button disabled={!canAct} onClick={() => onReorder('up')}>
              ▲ 위로
            </button>
            <button disabled={!canAct} onClick={() => onReorder('down')}>
              ▼ 아래로
            </button>
            <button disabled={!canAct} onClick={onDuplicate}>
              복제
            </button>
            <button disabled={!canAct} onClick={onDelete} className="danger">
              🗑 삭제
            </button>
          </div>

          <div className="toolbar-divider" />
        </>
      )}

      {/* 미리보기 모드: 내보내기 버튼 */}
      {previewMode && (
        <>
          <div className="toolbar-group">
            <button
              className="primary"
              onClick={onExport}
              disabled={exporting}
            >
              {exporting ? '내보내는 중…' : '⬇ PNG 저장'}
            </button>
          </div>
          <div className="toolbar-divider" />
        </>
      )}

      {/* 미리보기 토글 — 항상 표시 */}
      <div className="toolbar-group">
        <button
          className={previewMode ? 'preview-active' : 'preview-toggle'}
          onClick={onTogglePreview}
        >
          {previewMode ? '✏️ 편집으로 돌아가기' : '▶ 미리보기'}
        </button>
      </div>
    </div>
  );
}
