import { useCallback, useMemo, useState } from 'react';

import { EditorCanvas } from './components/EditorCanvas';
import { Inspector } from './components/Inspector';
import { NewPresetDialog } from './components/NewPresetDialog';
import { SaveDialog } from './components/SaveDialog';
import { Toolbar } from './components/Toolbar';
import {
  emptyPreset,
  getCanvas,
  uid,
  type CreateCanvasOp,
  type DrawImageOp,
  type DrawTextOp,
  type Operation,
  type Preset,
  type TakeCameraOp,
} from './lib/operations';
import { exportPreviewImage } from './lib/export';
import {
  loadPreset,
  packPreset,
  triggerDownload,
} from './lib/preset';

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

  // ── 미리보기 모드 상태 ──────────────────────────────────────────────
  const [previewMode, setPreviewMode] = useState(false);
  /** slotId → blob URL (미리보기에서 채운 사진) */
  const [previewFills, setPreviewFills] = useState<Map<string, string>>(new Map());
  /** 현재 웹캠이 활성화된 슬롯 ID */
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const clearPreviewFills = (fills: Map<string, string>) => {
    fills.forEach((url) => URL.revokeObjectURL(url));
  };

  const togglePreview = () => {
    setPreviewMode((m) => {
      if (m) {
        setPreviewFills((prev) => { clearPreviewFills(prev); return new Map(); });
        setActiveSlotId(null);
      }
      return !m;
    });
    setSelectedId(null);
  };

  const onActivateSlot = (slotId: string) => setActiveSlotId(slotId);

  const onFillSlot = useCallback((slotId: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    setPreviewFills((prev) => {
      const next = new Map(prev);
      const old = next.get(slotId);
      if (old) URL.revokeObjectURL(old);
      next.set(slotId, url);
      return next;
    });
    setActiveSlotId(null);
  }, []);

  const onCancelSlot = () => setActiveSlotId(null);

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
  // ───────────────────────────────────────────────────────────────────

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
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.filter((o) => o.id !== id),
    }));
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

  const onNew = () => setShowNewDialog(true);

  const onNewConfirm = (width: number, height: number) => {
    setAssets((prev) => { prev.forEach((_, url) => URL.revokeObjectURL(url)); return new Map(); });
    setThumbnailBlob(null);
    setPreset(emptyPreset('새 프레임', width, height, '#ffffff'));
    setSelectedId(null);
    setShowNewDialog(false);
    if (previewMode) {
      setPreviewMode(false);
      setPreviewFills((prev) => { clearPreviewFills(prev); return new Map(); });
    }
  };

  const onOpenFile = async (file: File) => {
    try {
      const loaded = await loadPreset(file);
      const nextAssets = new Map<string, AssetEntry>();
      for (const op of loaded.resolvedOperations) {
        if (op.op === 'drawImage' || op.op === 'takeCamera') {
          const src = (op as DrawImageOp | TakeCameraOp).source;
          if (src && src.startsWith('blob:')) {
            const orig = loaded.preset.operations.find((p) => p.id === op.id) as
              | DrawImageOp | TakeCameraOp | undefined;
            const archivePath = orig?.source;
            if (archivePath && archivePath.startsWith('assets/')) {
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
      if (previewMode) {
        setPreviewMode(false);
        setPreviewFills((prev) => { clearPreviewFills(prev); return new Map(); });
      }
    } catch (e) {
      console.error(e);
      alert('프리셋 로드 실패: ' + (e as Error).message);
    }
  };

  const onSave = () => setShowSaveDialog(true);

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

  const centerRect = useMemo(() => {
    const w = Math.round(canvas.width * 0.5);
    const h = Math.round(canvas.height * 0.15);
    return { x: (canvas.width - w) / 2, y: (canvas.height - h) / 2, width: w, height: h };
  }, [canvas.width, canvas.height]);

  const onAddText = () => {
    addOp({
      op: 'drawText',
      id: uid('text'),
      ...centerRect,
      text: '새 텍스트',
      fontSize: Math.round(canvas.width * 0.07),
      color: '#2b2418',
      align: 'center',
      weight: '600',
    } satisfies DrawTextOp);
  };

  const onAddImage = (file: File) => {
    const url = URL.createObjectURL(file);
    const archivePath = `assets/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    setAssets((prev) => { const next = new Map(prev); next.set(url, { archivePath, blob: file }); return next; });
    const place = (nw: number, nh: number) => {
      const maxW = canvas.width * 0.8;
      const maxH = canvas.height * 0.8;
      const scale = Math.min(maxW / nw, maxH / nh);
      addOp({
        op: 'drawImage',
        id: uid('img'),
        x: Math.round((canvas.width - Math.round(nw * scale)) / 2),
        y: Math.round((canvas.height - Math.round(nh * scale)) / 2),
        width: Math.round(nw * scale),
        height: Math.round(nh * scale),
        source: url,
        kind: 'image',
      } satisfies DrawImageOp);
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
    addOp({
      op: 'takeCamera',
      id: uid('cam'),
      x: (canvas.width - w) / 2,
      y: (canvas.height - h) / 2,
      width: w,
      height: h,
      slot: existing,
    } satisfies TakeCameraOp);
  };

  const updateCanvas = (patch: Partial<CreateCanvasOp>) => {
    setPreset((prev) => ({
      ...prev,
      operations: prev.operations.map((o, i) =>
        i === 0 && o.op === 'createCanvas' ? ({ ...o, ...patch } as CreateCanvasOp) : o,
      ),
    }));
  };

  return (
    <div className="app">
      {showSaveDialog && (
        <SaveDialog
          initialThumbnail={thumbnailBlob}
          onConfirm={onSaveConfirm}
          onCancel={() => setShowSaveDialog(false)}
        />
      )}
      {showNewDialog && (
        <NewPresetDialog
          onConfirm={onNewConfirm}
          onCancel={() => setShowNewDialog(false)}
        />
      )}
      <Toolbar
        onOpenFile={onOpenFile}
        onSave={onSave}
        onNew={onNew}
        onAddText={onAddText}
        onAddImage={onAddImage}
        onAddCameraSlot={onAddCameraSlot}
        onReorder={(d) => selectedId && reorderOp(selectedId, d)}
        onDuplicate={() => selectedId && duplicateOp(selectedId)}
        onDelete={() => selectedId && deleteOp(selectedId)}
        canAct={!!selectedId}
        bg={canvas.background ?? '#ffffff'}
        onChangeBg={(bg) => updateCanvas({ background: bg })}
        canvasName={preset.meta.name}
        onRename={(name) =>
          setPreset((prev) => ({ ...prev, meta: { ...prev.meta, name } }))
        }
        previewMode={previewMode}
        onTogglePreview={togglePreview}
        onExport={onExport}
        exporting={exporting}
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
          onFillSlot={onFillSlot}
          onCancelSlot={onCancelSlot}
        />
        {!previewMode && <Inspector op={selectedOp} onChange={updateOp} />}
      </div>
    </div>
  );
}

export default App;
