// 프레임을 백엔드에 업로드하는 다이얼로그.
// 메타 입력(title/description/isPublic/category) → 진행 표시 → 결과 → close.

import { useState } from 'react';

import {
  ADMIN_ONLY_FRAME_CATEGORY_IDS,
  FRAME_CATEGORIES,
  MAX_FRAME_CATEGORY_SELECT,
} from '../lib/frameCategories';
import type { PublicStatus } from '../lib/api';
import type { ProgressInfo } from '../lib/uploadFrame';

export type PublishConfirm = {
  title: string;
  description: string;
  isPublic: PublicStatus;
  categoryIds: number[];
};

type Props = {
  thumbnail: Blob | null;
  /** 호출자가 실제 업로드를 수행하며 진행률을 onProgress 로 알린다. */
  onConfirm: (
    meta: PublishConfirm,
    onProgress: (info: ProgressInfo) => void,
  ) => Promise<{ shareId: string }>;
  onCancel: () => void;
};

type Status =
  | { kind: 'idle' }
  | { kind: 'uploading'; message: string }
  | { kind: 'done'; shareId: string }
  | { kind: 'error'; message: string };

function progressMessage(info: ProgressInfo): string {
  switch (info.phase) {
    case 'assets':
      return `에셋 업로드 중… (${info.current}/${info.total})`;
    case 'thumbnail':
      return '썸네일 업로드 중…';
    case 'frame':
      return '프레임 등록 중…';
  }
}

export function PublishDialog({ thumbnail, onConfirm, onCancel }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState<PublicStatus>('PUBLIC');
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const visibleCategories = FRAME_CATEGORIES.filter(
    (c) => !ADMIN_ONLY_FRAME_CATEGORY_IDS.includes(c.id),
  );

  const toggleCategory = (id: number) => {
    setCategoryIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_FRAME_CATEGORY_SELECT) return [id];
      return [...prev, id];
    });
  };

  const disabledClose = status.kind === 'uploading';
  const canSubmit =
    title.trim().length > 0 && !!thumbnail && status.kind === 'idle';

  const handleClose = () => {
    if (disabledClose) return;
    onCancel();
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setStatus({ kind: 'uploading', message: '준비 중…' });
    try {
      const result = await onConfirm(
        {
          title: title.trim(),
          description: description.trim(),
          isPublic,
          categoryIds,
        },
        (info) => setStatus({ kind: 'uploading', message: progressMessage(info) }),
      );
      setStatus({ kind: 'done', shareId: result.shareId });
    } catch (e) {
      setStatus({
        kind: 'error',
        message: e instanceof Error ? e.message : '업로드에 실패했어요.',
      });
    }
  };

  return (
    <div
      className="dialog-overlay"
      onPointerDown={(e) => e.target === e.currentTarget && handleClose()}
    >
      <div className="dialog" style={{ width: 360 }}>
        <h3>서버에 업로드</h3>

        {!thumbnail && (
          <div style={{ color: 'var(--danger)', fontSize: 12 }}>
            먼저 미리보기에서 PNG 를 저장해 썸네일을 만들어 주세요.
          </div>
        )}

        <label className="field">
          <span style={{ fontSize: 12, color: 'var(--ink2)' }}>제목</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            disabled={status.kind !== 'idle'}
          />
        </label>

        <label className="field">
          <span style={{ fontSize: 12, color: 'var(--ink2)' }}>설명 (선택)</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            disabled={status.kind !== 'idle'}
          />
        </label>

        <div className="field">
          <span style={{ fontSize: 12, color: 'var(--ink2)' }}>공개 범위</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['PUBLIC', 'LINK_ONLY', 'PRIVATE'] as const).map((v) => (
              <button
                key={v}
                className={`dialog-preset-btn${isPublic === v ? ' active' : ''}`}
                onClick={() => setIsPublic(v)}
                disabled={status.kind !== 'idle'}
              >
                {v === 'PUBLIC' ? '공개' : v === 'LINK_ONLY' ? '링크 공유' : '비공개'}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span style={{ fontSize: 12, color: 'var(--ink2)' }}>
            카테고리 (최대 {MAX_FRAME_CATEGORY_SELECT}개)
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                className={`dialog-preset-btn${categoryIds.includes(c.id) ? ' active' : ''}`}
                onClick={() => toggleCategory(c.id)}
                disabled={status.kind !== 'idle'}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {status.kind === 'uploading' && (
          <div style={{ color: 'var(--ink2)', fontSize: 13 }}>{status.message}</div>
        )}
        {status.kind === 'error' && (
          <div style={{ color: 'var(--danger)', fontSize: 13 }}>{status.message}</div>
        )}
        {status.kind === 'done' && (
          <div style={{ color: 'var(--accent)', fontSize: 13 }}>
            업로드 완료! shareId: <code>{status.shareId}</code>
          </div>
        )}

        <div className="dialog-actions">
          <button onClick={handleClose} disabled={disabledClose}>
            {status.kind === 'done' ? '닫기' : '취소'}
          </button>
          {status.kind !== 'done' && (
            <button
              className="primary"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              업로드
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
