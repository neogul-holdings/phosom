import { useRef, useState, type ChangeEvent } from 'react';

type Props = {
  initialThumbnail: Blob | null;
  onConfirm: (thumbnail: Blob | null) => void;
  onCancel: () => void;
};

export function SaveDialog({ initialThumbnail, onConfirm, onCancel }: Props) {
  const [thumbnail, setThumbnail] = useState<Blob | null>(initialThumbnail);
  const [previewUrl, setPreviewUrl] = useState<string | null>(() =>
    initialThumbnail ? URL.createObjectURL(initialThumbnail) : null,
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = () => fileRef.current?.click();

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setThumbnail(f);
    setPreviewUrl(URL.createObjectURL(f));
    e.target.value = '';
  };

  const clearThumbnail = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setThumbnail(null);
    setPreviewUrl(null);
  };

  const handleConfirm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    onConfirm(thumbnail);
  };

  const handleCancel = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    onCancel();
  };

  return (
    <div
      className="dialog-overlay"
      onPointerDown={(e) => e.target === e.currentTarget && handleCancel()}
    >
      <div className="dialog">
        <h3>저장</h3>

        <div className="save-thumbnail-area">
          {previewUrl ? (
            <img className="save-thumbnail-preview" src={previewUrl} alt="thumbnail" />
          ) : (
            <div className="save-thumbnail-empty">썸네일 없음</div>
          )}
          <div className="save-thumbnail-actions">
            <button onClick={pickFile}>
              {previewUrl ? '썸네일 변경' : '썸네일 추가'}
            </button>
            {previewUrl && (
              <button onClick={clearThumbnail} className="danger-text">
                제거
              </button>
            )}
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={onFileChange}
        />

        <div className="dialog-actions">
          <button onClick={handleCancel}>취소</button>
          <button className="primary" onClick={handleConfirm}>
            저장 (.frame.preset)
          </button>
        </div>
      </div>
    </div>
  );
}
