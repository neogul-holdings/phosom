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
  // Map from blob: URL → archive path + blob. Used on save to re-embed.
  const [assets, setAssets] = useState<Map<string, AssetEntry>>(new Map());
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  const canvas: CreateCanvasOp = getCanvas(preset);
  const selectedOp =
    preset.operations.find((o) => o.id === selectedId) ?? null;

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
      // Skip index 0 (createCanvas).
      const j = dir === 'up' ? i + 1 : i - 1;
      if (j < 1 || j >= ops.length) return prev;
      [ops[i], ops[j]] = [ops[j], ops[i]];
      return { ...prev, operations: ops };
    });
  }, []);

  const onNew = () => setShowNewDialog(true);

  const onNewConfirm = (width: number, height: number) => {
    setAssets((prev) => {
      prev.forEach((_, url) => URL.revokeObjectURL(url));
      return new Map();
    });
    setThumbnailBlob(null);
    setPreset(emptyPreset('새 프레임', width, height, '#ffffff'));
    setSelectedId(null);
    setShowNewDialog(false);
  };

  const onOpenFile = async (file: File) => {
    try {
      const loaded = await loadPreset(file);
      const nextAssets = new Map<string, AssetEntry>();
      // For each resolved op, re-index the blob URL → archive path mapping
      // so we can save back to zip without losing assets.
      for (const op of loaded.resolvedOperations) {
        if (op.op === 'drawImage' || op.op === 'takeCamera') {
          const src = (op as DrawImageOp | TakeCameraOp).source;
          if (src && src.startsWith('blob:')) {
            const orig = loaded.preset.operations.find((p) => p.id === op.id) as
              | DrawImageOp
              | TakeCameraOp
              | undefined;
            const archivePath = orig?.source;
            if (archivePath && archivePath.startsWith('assets/')) {
              const blob = loaded.assets.get(archivePath);
              if (blob) nextAssets.set(src, { archivePath, blob });
            }
          }
        }
      }
      setPreset({
        ...loaded.preset,
        operations: loaded.resolvedOperations,
      });
      setSelectedId(null);
      setAssets(nextAssets);
      const thumbPath = loaded.preset.meta.thumbnail;
      setThumbnailBlob(thumbPath ? (loaded.assets.get(thumbPath) ?? null) : null);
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
      const blob = await packPreset({
        preset,
        assetsByBlobUrl: assets,
        thumbnail: thumbnail ?? undefined,
      });
      const filename = `${preset.meta.id || 'preset'}.frame.preset`;
      triggerDownload(blob, filename);
    } catch (e) {
      console.error(e);
      alert('저장 실패: ' + (e as Error).message);
    }
  };

  const centerRect = useMemo(() => {
    const w = Math.round(canvas.width * 0.5);
    const h = Math.round(canvas.height * 0.15);
    return {
      x: (canvas.width - w) / 2,
      y: (canvas.height - h) / 2,
      width: w,
      height: h,
    };
  }, [canvas.width, canvas.height]);

  const onAddText = () => {
    const op: DrawTextOp = {
      op: 'drawText',
      id: uid('text'),
      ...centerRect,
      text: '새 텍스트',
      fontSize: Math.round(canvas.width * 0.07),
      color: '#2b2418',
      align: 'center',
      weight: '600',
    };
    addOp(op);
  };

  const onAddImage = (file: File) => {
    const url = URL.createObjectURL(file);
    const archivePath = `assets/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    setAssets((prev) => {
      const next = new Map(prev);
      next.set(url, { archivePath, blob: file });
      return next;
    });
    const place = (nw: number, nh: number) => {
      const maxW = canvas.width * 0.8;
      const maxH = canvas.height * 0.8;
      const scale = Math.min(maxW / nw, maxH / nh);
      const w = Math.round(nw * scale);
      const h = Math.round(nh * scale);
      const op: DrawImageOp = {
        op: 'drawImage',
        id: uid('img'),
        x: Math.round((canvas.width - w) / 2),
        y: Math.round((canvas.height - h) / 2),
        width: w,
        height: h,
        source: url,
        kind: 'image',
      };
      addOp(op);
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
    const op: TakeCameraOp = {
      op: 'takeCamera',
      id: uid('cam'),
      x: (canvas.width - w) / 2,
      y: (canvas.height - h) / 2,
      width: w,
      height: h,
      slot: existing,
    };
    addOp(op);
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
      />
      <div className="workspace">
        <EditorCanvas
          preset={preset}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onChangeOp={updateOp}
        />
        <Inspector op={selectedOp} onChange={updateOp} />
      </div>
    </div>
  );
}

export default App;
