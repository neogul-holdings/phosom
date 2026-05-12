import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { EditorCanvas } from './components/EditorCanvas';
import { Inspector } from './components/Inspector';
import { NewPresetDialog } from './components/NewPresetDialog';
import { PublishDialog } from './components/PublishDialog';
import { SaveDialog } from './components/SaveDialog';
import { Toolbar } from './components/Toolbar';
import { type WebcamSlotHandle } from './components/WebcamSlot';
import { useAuth } from './lib/AuthContext';
import {
  emptyPreset,
  getCanvas,
  uid,
  type CreateCanvasOp,
  type DrawImageOp,
  type DrawTextOp,
  type Operation,
  type Preset,
  type PresetMeta,
  type TakeCameraOp,
} from './lib/operations';
import { exportPreviewImage } from './lib/export';
import { loadPreset, packPreset, triggerDownload } from './lib/preset';
import { uploadFrame } from './lib/uploadFrame';

import './App.css';

type AssetEntry = { archivePath: string; blob: Blob };

function App() {
  const [preset, setPreset] = useState<Preset>(() =>
    emptyPreset('새 프레임', 1080, 1920, '#ffffff'),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [assets, setAssets] = useState<Map<string, AssetEntry>>(new Map());
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showPublishDialog, setShowPublishDialog] = useState(false);

  const { user, accessToken, loading: authLoading, error: authError, loginKakao, logout, clearError } = useAuth();
  void authLoading; // 향후 로딩 UI 에 사용 — 현재는 빌드 경고 회피용 참조.

  // ── 미리보기 모드 ────────────────────────────────────────────────────
  const [previewMode, setPreviewMode] = useState(false);
  const [previewFills, setPreviewFills] = useState<Map<string, string>>(new Map());
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // 툴바 캡처 버튼이 현재 활성 WebcamSlot 의 capture() 를 호출하기 위한 ref
  const webcamRef = useRef<WebcamSlotHandle>(null);

  // preset 을 useCallback 클로저에서 최신 값으로 읽기 위한 ref
  const presetRef = useRef(preset);
  presetRef.current = preset;

  /** slot 번호 순으로 정렬된 카메라 슬롯 목록 */
  const cameraSlots = useMemo(
    () =>
      preset.operations
        .filter((o): o is TakeCameraOp => o.op === 'takeCamera')
        .sort((a, b) => a.slot - b.slot),
    [preset.operations],
  );

  const clearPreviewFills = (fills: Map<string, string>) =>
    fills.forEach((url) => URL.revokeObjectURL(url));

  /** 미리보기 진입 시 첫 슬롯 자동 활성화 */
  const togglePreview = () => {
    setPreviewMode((m) => {
      if (!m) {
        const slots = presetRef.current.operations
          .filter((o): o is TakeCameraOp => o.op === 'takeCamera')
          .sort((a, b) => a.slot - b.slot);
        setActiveSlotId(slots[0]?.id ?? null);
      } else {
        setPreviewFills((prev) => { clearPreviewFills(prev); return new Map(); });
        setActiveSlotId(null);
      }
      return !m;
    });
    setSelectedId(null);
  };

  const onActivateSlot = (slotId: string) => setActiveSlotId(slotId);
  const onCancelSlot = () => setActiveSlotId(null);

  /** 촬영/파일 완료 → 슬롯 채우기 + 다음 슬롯으로 자동 이동 */
  const onFillSlot = useCallback((slotId: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    setPreviewFills((prev) => {
      const next = new Map(prev);
      const old = next.get(slotId);
      if (old) URL.revokeObjectURL(old);
      next.set(slotId, url);
      return next;
    });
    // 다음 슬롯으로 이동
    const slots = presetRef.current.operations
      .filter((o): o is TakeCameraOp => o.op === 'takeCamera')
      .sort((a, b) => a.slot - b.slot);
    const idx = slots.findIndex((s) => s.id === slotId);
    setActiveSlotId(slots[idx + 1]?.id ?? null);
  }, []);

  /** 툴바 촬영 버튼 → 현재 활성 슬롯에서 캡처 */
  const onCapture = () => webcamRef.current?.capture();

  const onExport = async () => {
    setExporting(true);
    try {
      const blob = await exportPreviewImage(preset, previewFills);
      triggerDownload(blob, `${preset.meta.name || 'preview'}-${Date.now()}.png`);
    } catch (e) {
      console.error(e);
      alert('내보내기 실패: ' + (e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  // 툴바 캡처 버튼 레이블
  const captureLabel = useMemo(() => {
    if (!activeSlotId || cameraSlots.length === 0) return '📸 촬영';
    const idx = cameraSlots.findIndex((s) => s.id === activeSlotId);
    return `📸 촬영 (${idx + 1}/${cameraSlots.length})`;
  }, [activeSlotId, cameraSlots]);
  // ─────────────────────────────────────────────────────────────────────

  const canvas: CreateCanvasOp = getCanvas(preset);
  const selectedOp = preset.operations.find((o) => o.id === selectedId) ?? null;

  const updateOp = useCallback(
    (id: string, patch: Partial<Operation>) => {
      setPreset((prev) => ({
        ...prev,
        operations: prev.operations.map((o) =>
          o.id === id ? ({ ...o, ...patch } as Operation) : o,
        ),
      }));
    },
    [],
  );

  const addOp = useCallback((op: Operation) => {
    setPreset((prev) => ({ ...prev, operations: [...prev.operations, op] }));
    setSelectedId(op.id);
  }, []);

  const duplicateOp = useCallback((id: string) => {
    setPreset((prev) => {
      const op = prev.operations.find((o) => o.id === id);
      if (!op) return prev;
      const clone = { ...op, id: uid(op.op) } as Operation;
      if ('x' in clone) (clone as { x: number }).x += 20;
      if ('y' in clone) (clone as { y: number }).y += 20;
      setSelectedId(clone.id);
      return { ...prev, operations: [...prev.operations, clone] };
    });
  }, []);

  const deleteOp = useCallback((id: string) => {
    setPreset((prev) => ({ ...prev, operations: prev.operations.filter((o) => o.id !== id) }));
    setSelectedId(null);
  }, []);

  const reorderOp = useCallback((id: string, dir: 'up' | 'down') => {
    setPreset((prev) => {
      const ops = [...prev.operations];
      const i = ops.findIndex((o) => o.id === id);
      if (i < 0) return prev;
      const j = dir === 'up' ? i + 1 : i - 1;
      if (j < 1 || j >= ops.length) return prev;
      [ops[i], ops[j]] = [ops[j], ops[i]];
      return { ...prev, operations: ops };
    });
  }, []);

  const resetPreview = () => {
    if (previewMode) {
      setPreviewMode(false);
      setPreviewFills((prev) => { clearPreviewFills(prev); return new Map(); });
      setActiveSlotId(null);
    }
  };

  const onNewConfirm = (width: number, height: number) => {
    setAssets((prev) => { prev.forEach((_, url) => URL.revokeObjectURL(url)); return new Map(); });
    setThumbnailBlob(null);
    setPreset(emptyPreset('새 프레임', width, height, '#ffffff'));
    setSelectedId(null);
    setShowNewDialog(false);
    resetPreview();
  };

  const onOpenFile = async (file: File) => {
    try {
      const loaded = await loadPreset(file);
      const nextAssets = new Map<string, AssetEntry>();
      for (const op of loaded.resolvedOperations) {
        if (op.op === 'drawImage' || op.op === 'takeCamera') {
          const src = (op as DrawImageOp | TakeCameraOp).source;
          if (src?.startsWith('blob:')) {
            const orig = loaded.preset.operations.find((p) => p.id === op.id) as DrawImageOp | TakeCameraOp | undefined;
            const archivePath = orig?.source;
            if (archivePath?.startsWith('assets/')) {
              const blob = loaded.assets.get(archivePath);
              if (blob) nextAssets.set(src, { archivePath, blob });
            }
          }
        }
      }
      setPreset({ ...loaded.preset, operations: loaded.resolvedOperations });
      setSelectedId(null);
      setAssets(nextAssets);
      const thumbPath = loaded.preset.meta.thumbnail;
      setThumbnailBlob(thumbPath ? (loaded.assets.get(thumbPath) ?? null) : null);
      resetPreview();
    } catch (e) {
      console.error(e);
      alert('프리셋 로드 실패: ' + (e as Error).message);
    }
  };

  const onSaveConfirm = async (thumbnail: Blob | null) => {
    setShowSaveDialog(false);
    setThumbnailBlob(thumbnail);
    try {
      const blob = await packPreset({ preset, assetsByBlobUrl: assets, thumbnail: thumbnail ?? undefined });
      triggerDownload(blob, `${preset.meta.id || 'preset'}.frame.preset`);
    } catch (e) {
      console.error(e);
      alert('저장 실패: ' + (e as Error).message);
    }
  };

  const onLogin = () => {
    // loginKakao() 는 location.href 를 바꾸는 redirect — Promise 가 아니다.
    loginKakao();
  };

  const onLogout = async () => {
    try {
      await logout();
    } catch (e) {
      console.error(e);
    }
  };

  // 콜백 처리 중 발생한 에러를 한 번만 표시.
  useEffect(() => {
    if (authError) {
      alert('로그인 실패: ' + authError);
      clearError();
    }
  }, [authError, clearError]);

  const onPublishConfirm = async (
    meta: {
      title: string;
      description: string;
      isPublic: 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE';
      categoryIds: number[];
    },
    onProgress: Parameters<typeof uploadFrame>[0]['onProgress'],
  ) => {
    if (!accessToken) throw new Error('로그인이 필요해요.');
    // 업로드 시점의 캔버스를 그대로 캡쳐해 썸네일로 사용 — 사용자가
    // 별도로 미리보기→저장 단계를 거치지 않아도 되도록.
    // 빈 카메라 슬롯은 placeholder 로 표시해 어디가 촬영 영역인지 보이게 함.
    const thumbnail = await exportPreviewImage(preset, new Map(), {
      emptyCameraSlotPlaceholder: true,
    });
    const result = await uploadFrame({
      preset,
      assetsByBlobUrl: assets,
      thumbnail,
      meta: {
        title: meta.title,
        description: meta.description || undefined,
        isPublic: meta.isPublic,
        categoryIds: meta.categoryIds.length > 0 ? meta.categoryIds : undefined,
      },
      accessToken,
      onProgress,
    });
    return { shareId: result.shareId };
  };

  const centerRect = useMemo(() => {
    const w = Math.round(canvas.width * 0.5);
    const h = Math.round(canvas.height * 0.15);
    return { x: (canvas.width - w) / 2, y: (canvas.height - h) / 2, width: w, height: h };
  }, [canvas.width, canvas.height]);

  const onAddText = () => {
    addOp({ op: 'drawText', id: uid('text'), ...centerRect, text: '새 텍스트', fontSize: Math.round(canvas.width * 0.07), color: '#2b2418', align: 'center', weight: '600' } satisfies DrawTextOp);
  };

  const onAddImage = (file: File) => {
    const url = URL.createObjectURL(file);
    const archivePath = `assets/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    setAssets((prev) => { const next = new Map(prev); next.set(url, { archivePath, blob: file }); return next; });
    const place = (nw: number, nh: number) => {
      const scale = Math.min((canvas.width * 0.8) / nw, (canvas.height * 0.8) / nh);
      addOp({ op: 'drawImage', id: uid('img'), x: Math.round((canvas.width - Math.round(nw * scale)) / 2), y: Math.round((canvas.height - Math.round(nh * scale)) / 2), width: Math.round(nw * scale), height: Math.round(nh * scale), source: url, kind: 'image' } satisfies DrawImageOp);
    };
    const img = new Image();
    img.onload = () => place(img.naturalWidth, img.naturalHeight);
    img.onerror = () => place(canvas.width * 0.6, canvas.height * 0.6);
    img.src = url;
  };

  const onAddCameraSlot = () => {
    const existing = preset.operations.filter((o) => o.op === 'takeCamera').length;
    const w = Math.round(canvas.width * 0.7);
    const h = Math.round(w * 1.2);
    addOp({ op: 'takeCamera', id: uid('cam'), x: (canvas.width - w) / 2, y: (canvas.height - h) / 2, width: w, height: h, slot: existing } satisfies TakeCameraOp);
  };

  const updateCanvas = (patch: Partial<CreateCanvasOp>) => {
    setPreset((prev) => ({ ...prev, operations: prev.operations.map((o, i) => i === 0 && o.op === 'createCanvas' ? ({ ...o, ...patch } as CreateCanvasOp) : o) }));
  };

  return (
    <div className="app">
      {showSaveDialog && (
        <SaveDialog initialThumbnail={thumbnailBlob} onConfirm={onSaveConfirm} onCancel={() => setShowSaveDialog(false)} />
      )}
      {showNewDialog && (
        <NewPresetDialog onConfirm={onNewConfirm} onCancel={() => setShowNewDialog(false)} />
      )}
      {showPublishDialog && (
        <PublishDialog
          onConfirm={onPublishConfirm}
          onCancel={() => setShowPublishDialog(false)}
        />
      )}
      <Toolbar
        onOpenFile={onOpenFile}
        onSave={() => setShowSaveDialog(true)}
        onNew={() => setShowNewDialog(true)}
        onAddText={onAddText}
        onAddImage={onAddImage}
        onAddCameraSlot={onAddCameraSlot}
        onReorder={(d) => selectedId && reorderOp(selectedId, d)}
        onDuplicate={() => selectedId && duplicateOp(selectedId)}
        onDelete={() => selectedId && deleteOp(selectedId)}
        canAct={!!selectedId}
        bg={canvas.background ?? '#ffffff'}
        onChangeBg={(bg) => updateCanvas({ background: bg })}
        previewMode={previewMode}
        onTogglePreview={togglePreview}
        onCapture={onCapture}
        captureLabel={captureLabel}
        canCapture={activeSlotId !== null}
        onExport={onExport}
        exporting={exporting}
        userNickname={user?.nickname ?? null}
        onLogin={onLogin}
        onLogout={onLogout}
        onPublish={() => setShowPublishDialog(true)}
      />
      <div className={`workspace${previewMode ? ' workspace-preview' : ''}`}>
        <EditorCanvas
          preset={preset}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onChangeOp={updateOp}
          previewMode={previewMode}
          previewFills={previewFills}
          activeSlotId={activeSlotId}
          onActivateSlot={onActivateSlot}
          onCancelSlot={onCancelSlot}
          onFillSlot={onFillSlot}
          webcamRef={webcamRef}
        />
        {!previewMode && (
          <Inspector
            op={selectedOp}
            onChange={updateOp}
            meta={preset.meta}
            onChangeMeta={(patch) =>
              setPreset((prev) => ({ ...prev, meta: { ...prev.meta, ...patch } as PresetMeta }))
            }
          />
        )}
      </div>
    </div>
  );
}

export default App;
