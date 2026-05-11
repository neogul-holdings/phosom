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
  previewMode: boolean;
  onTogglePreview: () => void;
  /** 현재 활성 슬롯 촬영 */
  onCapture: () => void;
  /** "📸 촬영 (1/3)" 또는 "모두 완료" 등 */
  captureLabel: string;
  /** 촬영 버튼 활성화 여부 */
  canCapture: boolean;
  onExport: () => void;
  exporting: boolean;
  // ── 서버 업로드 / 인증 ──────────────────────────────────────────────
  /** 로그인된 사용자 닉네임. null 이면 비로그인. */
  userNickname: string | null;
  onLogin: () => void;
  onLogout: () => void;
  /** 서버 업로드 다이얼로그 열기. */
  onPublish: () => void;
};

export function Toolbar({
  onOpenFile, onSave, onNew,
  onAddText, onAddImage, onAddCameraSlot,
  onReorder, onDuplicate, onDelete, canAct,
  bg, onChangeBg,
  previewMode, onTogglePreview,
  onCapture, captureLabel, canCapture,
  onExport, exporting,
  userNickname, onLogin, onLogout, onPublish,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) onOpenFile(f); e.target.value = '';
  };
  const onImgChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) onAddImage(f); e.target.value = '';
  };

  return (
    <div className={`toolbar${previewMode ? ' toolbar-preview-mode' : ''}`}>
      {/* 파일 작업 */}
      <div className="toolbar-group">
        <button onClick={onNew} disabled={previewMode}>새로 만들기</button>
        <button onClick={() => fileRef.current?.click()} disabled={previewMode}>열기</button>
        <button onClick={onSave} className="primary" disabled={previewMode}>
          저장 (.frame.preset)
        </button>
        <button
          onClick={onPublish}
          className="primary"
          disabled={previewMode || !userNickname}
          title={userNickname ? '서버에 업로드' : '먼저 로그인 해주세요'}
        >
          ↑ 서버에 업로드
        </button>
        <input ref={fileRef} type="file" accept=".frame.preset,.zip,application/zip" style={{ display: 'none' }} onChange={onFileChange} />
      </div>

      <div className="toolbar-divider" />

      {!previewMode ? (
        <>
          <div className="toolbar-group">
            <label className="toolbar-field">
              배경
              <input type="color" value={bg} onChange={(e) => onChangeBg(e.target.value)} />
            </label>
          </div>

          <div className="toolbar-divider" />

          <div className="toolbar-group">
            <button onClick={onAddText}>+ 텍스트</button>
            <button onClick={() => imgRef.current?.click()}>+ 이미지</button>
            <button onClick={onAddCameraSlot}>+ 카메라 슬롯</button>
            <input ref={imgRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onImgChange} />
          </div>

          <div className="toolbar-divider" />

          <div className="toolbar-group">
            <button disabled={!canAct} onClick={() => onReorder('up')}>▲ 위로</button>
            <button disabled={!canAct} onClick={() => onReorder('down')}>▼ 아래로</button>
            <button disabled={!canAct} onClick={onDuplicate}>복제</button>
            <button disabled={!canAct} onClick={onDelete} className="danger">🗑 삭제</button>
          </div>

          <div className="toolbar-divider" />
        </>
      ) : (
        <>
          {/* 미리보기: 촬영 버튼 */}
          <div className="toolbar-group">
            <button
              className={`capture-btn${canCapture ? ' capture-btn-active' : ''}`}
              onClick={onCapture}
              disabled={!canCapture}
            >
              {captureLabel}
            </button>
          </div>

          <div className="toolbar-divider" />

          {/* 미리보기: 내보내기 */}
          <div className="toolbar-group">
            <button className="primary" onClick={onExport} disabled={exporting}>
              {exporting ? '내보내는 중…' : '⬇ PNG 저장'}
            </button>
          </div>

          <div className="toolbar-divider" />
        </>
      )}

      {/* 미리보기 토글 */}
      <div className="toolbar-group">
        <button
          className={previewMode ? 'preview-active' : 'preview-toggle'}
          onClick={onTogglePreview}
        >
          {previewMode ? '✏️ 편집으로 돌아가기' : '▶ 미리보기'}
        </button>
      </div>

      {/* 인증 — 가장 오른쪽 */}
      <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
        {userNickname ? (
          <>
            <span style={{ fontSize: 13, color: 'var(--ink2)' }}>
              {userNickname}
            </span>
            <button onClick={onLogout}>로그아웃</button>
          </>
        ) : (
          <button onClick={onLogin}>카카오 로그인</button>
        )}
      </div>
    </div>
  );
}
